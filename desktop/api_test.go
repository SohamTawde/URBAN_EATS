package main

import (
	"context"
	"encoding/json"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"golang.org/x/crypto/bcrypt"
	"net/http/httptest"
	"os"
	"os/exec"
	"testing"
	"time"
	"urbaneats/desktop/internal/bridge"
)

func fixture(t *testing.T) (*mongo.Database, string) {
	t.Helper()
	db := local(t).Database("foodies_desktop_test_" + bson.NewObjectID().Hex())
	ctx := context.Background()
	t.Cleanup(func() {
		if err := db.Drop(ctx); err != nil {
			t.Error(err)
		}
	})
	if err := setupBookings(ctx, db); err != nil {
		t.Fatal(err)
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte("fixture-pass"), bcrypt.MinCost)
	for name, role := range map[string]string{"owner": "OWNER", "waiter": "WAITER", "guest": "USER", "second": "ROLE_USER"} {
		_, err := db.Collection("users").InsertOne(ctx, bson.M{"email": name + "@example.invalid", "name": name, "emailVerified": true, "password": string(hash), "role": role})
		if err != nil {
			t.Fatal(err)
		}
	}
	_, err := db.Collection("foods").InsertOne(ctx, bson.M{"name": "Classic Burger", "price": 199.0, "img": "/assets/classic-burger.jpeg", "category": "Burgers", "available": true})
	if err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(newServer(db).routes())
	t.Cleanup(func() { server.CloseClientConnections(); server.Close() })
	t.Setenv("URBAN_API", server.URL)
	return db, server.URL
}

type reply struct {
	Data  json.RawMessage
	Error string
}

func invoke(c *bridge.Client, method string, body payload) reply {
	b, _ := json.Marshal(body)
	response, err := c.Call(method, string(b))
	if err != nil {
		return reply{Error: err.Error()}
	}
	var out reply
	if json.Unmarshal([]byte(response), &out) != nil {
		return reply{Error: "invalid JSON"}
	}
	return out
}
func TestConnected(t *testing.T) {
	db, _ := fixture(t)
	must := func(c *bridge.Client, m string, p payload) json.RawMessage {
		t.Helper()
		out := invoke(c, m, p)
		if out.Error != "" {
			t.Fatalf("%s: %s", m, out.Error)
		}
		return out.Data
	}
	reject := func(c *bridge.Client, m string, p payload) {
		if invoke(c, m, p).Error == "" {
			t.Fatalf("Unexpected success for %s", m)
		}
	}
	owner, waiter, c, d := bridge.New("owner"), bridge.New("waiter"), bridge.New("customer"), bridge.New("customer")
	login := func(name string) payload { return payload{Email: name + "@example.invalid", Password: "fixture-pass"} }
	reject(owner, "workspace", payload{})
	reject(owner, "login", login("guest"))
	must(owner, "login", login("owner"))
	must(waiter, "login", login("waiter"))
	must(c, "login", login("guest"))
	must(d, "login", login("second"))
	reject(c, "workspace", payload{})
	reject(waiter, "save", payload{})
	var menu []Dish
	json.Unmarshal(must(c, "menu", payload{}), &menu)
	if len(menu) != 1 {
		t.Fatal("menu")
	}
	oid := bson.NewObjectID().Hex()
	p := payload{ID: oid, Lines: []RequestItem{{ID: menu[0].ID.Hex(), Qty: 1, Price: 199}}, Address: "Test street, Vashi", Total: 1}
	reject(c, "order", p)
	p.Total = 24896
	var before string
	json.Unmarshal(must(owner, "watch", payload{}), &before)
	wait := make(chan reply, 1)
	go func() { wait <- invoke(owner, "watch", payload{Revision: before}) }()
	must(c, "order", p)
	must(c, "order", p)
	select {
	case rev := <-wait:
		if rev.Error != "" || string(rev.Data) == "\""+before+"\"" {
			t.Fatal("stale revision")
		}
	case <-time.After(3 * time.Second):
		t.Fatal("missed live event")
	}
	var snap Snapshot
	json.Unmarshal(must(owner, "workspace", payload{}), &snap)
	if len(snap.Orders) != 1 || snap.Orders[0].Total != 248.96 || snap.Orders[0].Payment != "COD" {
		t.Fatal("incorrect delivery")
	}
	must(owner, "advance", payload{ID: oid, Previous: "PLACED"})
	// Changing availability invalidates a cart created from a stale menu.
	dish := payload{ID: menu[0].ID.Hex(), Name: "Classic Burger", Category: "Burgers", Price: 199, Eta: 15, Available: false}
	must(owner, "save", dish)
	stale := p
	stale.ID = bson.NewObjectID().Hex()
	reject(c, "order", stale)
	if string(must(c, "menu", payload{})) != "[]" {
		t.Fatal("unavailable food leaked")
	}
	dish.Available = true
	dish.Version = 1
	must(owner, "save", dish)
	var h activity
	json.Unmarshal(must(c, "history", payload{}), &h)
	if len(h.Orders) != 1 || h.Orders[0].Status != "PREPARING" {
		t.Fatal("customer history")
	}
	json.Unmarshal(must(d, "history", payload{}), &h)
	if len(h.Orders) != 0 {
		t.Fatal("cross-account disclosure")
	}
	b := payload{ID: bson.NewObjectID().Hex(), Date: time.Now().In(india).AddDate(0, 0, 1).Format(time.DateOnly), Time: "19:00", Guests: 3, Table: 1}
	reject(c, "book", b)
	b.Table = 4
	b2 := b
	b2.Time = "19:30"
	b2.ID = bson.NewObjectID().Hex()
	gate := make(chan reply, 2)
	for _, v := range []payload{b, b2} {
		go func() { gate <- invoke(c, "book", v) }()
	}
	if ((<-gate).Error == "") == ((<-gate).Error == "") {
		t.Fatal("exactly one concurrent reservation should succeed")
	}
	json.Unmarshal(must(owner, "workspace", payload{}), &snap)
	if len(snap.Bookings) != 1 {
		t.Fatal("booking missing")
	}
	cancel := payload{ID: snap.Bookings[0].ID.Hex()}
	reject(d, "cancel", cancel)
	must(c, "cancel", cancel)
	b.ID = bson.NewObjectID().Hex()
	must(c, "book", b)
	must(c, "book", b)
	b2.ID = bson.NewObjectID().Hex()
	reject(d, "book", b2)
	b2.ID = bson.NewObjectID().Hex()
	b2.Time = "20:30"
	must(d, "book", b2)
	must(waiter, "send", payload{Table: 2, ID: bson.NewObjectID().Hex(), Lines: p.Lines})
	var svc Service
	json.Unmarshal(must(waiter, "service", payload{}), &svc)
	if len(svc.Tickets) != 1 || svc.Tickets[0].Table != 2 {
		t.Fatal("waiter isolation")
	}
	must(c, "logout", payload{})
	reject(c, "history", payload{})
	if count, _ := db.Collection("orders").CountDocuments(context.Background(), bson.M{}); count != 2 {
		t.Fatal(count)
	}
}
func TestWebFlows(t *testing.T) {
	if os.Getenv("URBAN_BROWSER_TEST") != "1" {
		t.Skip("Set URBAN_BROWSER_TEST=1 with Python Playwright installed")
	}
	_, origin := fixture(t)
	cmd := exec.Command("python", "check_live.py", origin)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		t.Fatal(err)
	}
}

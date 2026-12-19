package main

import (
	"context"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	opt "go.mongodb.org/mongo-driver/v2/mongo/options"
	"golang.org/x/crypto/bcrypt"
	"os"
	"testing"
	"time"
)

func TestLocked(t *testing.T) {
	a := &App{}
	if _, err := a.Workspace(); err != unauthorized || a.Advance("", "") != unauthorized || a.SaveDish("", "", "", 0, 0, false, false, 0) != unauthorized || a.Reply("", "") != unauthorized {
		t.Fatal("Unauthenticated access")
	}
}
func local(t *testing.T) *mongo.Client {
	t.Helper()
	if os.Getenv("URBAN_TEST_LOCAL") != "1" {
		t.Skip("Set URBAN_TEST_LOCAL=1 to test with local MongoDB")
	}
	c, err := mongo.Connect(opt.Client().ApplyURI(localURI).SetDirect(true).SetServerSelectionTimeout(3 * time.Second))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.Disconnect(context.Background()) })
	return c
}
func TestReadLocal(t *testing.T) {
	a := &App{db: local(t).Database("foodies"), owner: "read-only test", expires: time.Now().Add(time.Minute)}
	s, err := a.Workspace()
	if err != nil {
		t.Fatal(err)
	}
	t.Log("orders, dishes, bookings, reviews", len(s.Orders), len(s.Menu), len(s.Bookings), len(s.Reviews))
}
func TestOwnerFlow(t *testing.T) {
	ctx := context.Background()
	db := local(t).Database("foodies_desktop_test_" + bson.NewObjectID().Hex())
	defer func() {
		if err := db.Drop(ctx); err != nil {
			t.Fatal(err)
		}
	}()
	a := &App{db: db}
	add := func(collection string, doc bson.M) string {
		r, err := db.Collection(collection).InsertOne(ctx, doc)
		if err != nil {
			t.Fatal(err)
		}
		return r.InsertedID.(bson.ObjectID).Hex()
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte("example"), bcrypt.MinCost)
	add("users", bson.M{"role": "OWNER", "name": "Test", "email": "test@example.invalid", "password": string(hash), "emailVerified": "true"})
	add("users", bson.M{"role": "USER", "email": "staff@example.invalid", "password": string(hash), "emailVerified": true})
	if _, err := a.Login("staff@example.invalid", "example"); err == nil {
		t.Fatal("Role check failed")
	}
	if _, err := a.Login("test@example.invalid", "wrong"); err == nil {
		t.Fatal("Password check failed")
	}
	if _, err := a.Login("Test@example.invalid", "example"); err != nil {
		t.Fatal(err)
	}
	order := add("orders", bson.M{"status": "Pending"})
	review := add("feedbacks", bson.M{"message": "Good"})
	dish := add("foods", bson.M{"name": "Pasta", "img": "keep", "rating": 4.5})
	if err := a.Advance(order, "Pending"); err != nil {
		t.Fatal(err)
	}
	if a.Advance(order, "Pending") != conflict {
		t.Fatal("Stale order")
	}
	for _, s := range []string{"PREPARING", "OUT_FOR_DELIVERY"} {
		if err := a.Advance(order, s); err != nil {
			t.Fatal(err)
		}
	}
	if a.Advance(order, "DELIVERED") == nil {
		t.Fatal("Terminal status")
	}
	if err := a.Reply(review, "Thanks"); err != nil || a.Reply(review, "Again") != conflict {
		t.Fatal("Reply protection", err)
	}
	if a.SaveDish("", "Test", "Food", -1, 20, true, true, 0) == nil {
		t.Fatal("Negative price")
	}
	if err := a.SaveDish(dish, "Pasta", "Food", 200.5, 15, true, false, 0); err != nil {
		t.Fatal(err)
	}
	if a.SaveDish(dish, "Changed", "Food", 200, 15, true, true, 0) != conflict {
		t.Fatal("Stale dish")
	}
	if err := a.SaveDish("", "Toast", "Food", 40, 5, true, true, 0); err != nil {
		t.Fatal(err)
	}
	s, err := a.Workspace()
	if err != nil || len(s.Menu) != 2 || s.Menu[0].Img != "keep" || *s.Menu[0].Available || s.Orders[0].Status != "DELIVERED" || s.Reviews[0].Reply != "Thanks" {
		t.Fatal("Read after update", err)
	}
	a.Logout()
	if _, err := a.Workspace(); err != unauthorized {
		t.Fatal("Failed logout")
	}
}

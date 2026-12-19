package main

import (
	"context"
	"go.mongodb.org/mongo-driver/v2/bson"
	"golang.org/x/crypto/bcrypt"
	"testing"
	"time"
)

func TestServiceWorkflow(t *testing.T) {
	ctx := context.Background()
	db := local(t).Database("foodies_desktop_test_" + bson.NewObjectID().Hex())
	defer func() {
		if err := db.Drop(ctx); err != nil {
			t.Fatal(err)
		}
	}()
	a := &App{db: db, owner: "Test", expires: time.Now().Add(time.Minute)}
	w := &Waiter{auth: &App{db: db}}
	if _, err := w.Service(); err != unauthorized {
		t.Fatal("login missing")
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte("fixture"), bcrypt.MinCost)
	_, err := db.Collection("users").InsertOne(ctx, bson.M{"name": "Test Waiter", "email": "test@example.invalid", "role": "WAITER", "password": string(hash), "emailVerified": true})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = w.Login("test@example.invalid", "fixture"); err != nil {
		t.Fatal(err)
	}
	if err = a.SaveDish("", "Bread", "Snacks", 99.8, 5, true, true, 0); err != nil {
		t.Fatal(err)
	}
	svc, err := w.Service()
	if err != nil || len(svc.Menu) != 1 {
		t.Fatal(err)
	}
	req := []RequestItem{{ID: svc.Menu[0].ID.Hex(), Qty: 2, Note: "Hot", Price: 50}}
	id := bson.NewObjectID().Hex()
	if w.Send(6, id, req) == nil {
		t.Fatal("incorrect price accepted")
	}
	req[0].Price = 99.8
	for i := 0; i < 2; i++ {
		if err = w.Send(6, id, req); err != nil {
			t.Fatal(err)
		}
	}
	snap, err := a.Workspace()
	if err != nil || len(snap.Orders) != 1 || snap.Orders[0].Table != 6 || snap.Orders[0].Total != 209.58 || snap.Orders[0].Items[0].Note != "Hot" {
		t.Fatal("wrong order", err)
	}
	if w.Serve(6, id) == nil || w.Cash(6, []string{id}) == nil {
		t.Fatal("premature serve/payment")
	}
	for _, state := range []string{"PLACED", "PREPARING"} {
		if err = a.Advance(id, state); err != nil {
			t.Fatal(err)
		}
	}
	if w.Serve(4, id) == nil {
		t.Fatal("wrong table")
	}
	if err = w.Serve(6, id); err != nil {
		t.Fatal(err)
	}
	if err = w.Cash(6, []string{id}); err != nil {
		t.Fatal(err)
	}
	if w.Cash(6, []string{id}) == nil {
		t.Fatal("duplicate collection")
	}
	svc, err = w.Service()
	if err != nil || len(svc.Tickets) != 0 {
		t.Fatal("table not closed")
	}
	w.Logout()
	if w.Send(6, id, req) != unauthorized {
		t.Fatal("send after logout")
	}
}

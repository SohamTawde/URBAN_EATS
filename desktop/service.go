package main

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

type Waiter struct{ auth *App }
type Service struct {
	Menu     []Dish
	Tickets  []Order
	Bookings []Booking
}
type RequestItem struct {
	ID, Note string
	Qty      int
	Price    float64
}

func (w *Waiter) Login(email, password string) (string, error) {
	return w.auth.login(email, password, bson.A{"WAITER", "ROLE_WAITER", "OWNER", "ROLE_OWNER"})
}
func (w *Waiter) Logout()       { w.auth.Logout() }
func tableKey(table int) string { return fmt.Sprintf("DINE_IN_TABLE_%d", table) }
func identifyTables(rows []Order) {
	for i, r := range rows {
		n, err := strconv.Atoi(strings.TrimPrefix(r.Reference, "DINE_IN_TABLE_"))
		if err == nil && n > 0 && n <= 10 && r.Reference == tableKey(n) {
			rows[i].Table = n
		}
		rows[i].Reference = ""
	}
}
func (w *Waiter) Service() (Service, error) {
	a := w.auth
	a.mu.Lock()
	defer a.mu.Unlock()
	var s Service
	if !a.authorized() {
		return s, unauthorized
	}
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	if err := readRows(ctx, a.db, "foods", "name", 1, 0, &s.Menu); err != nil {
		return Service{}, err
	}
	s.Tickets = []Order{}
	cur, err := a.db.Collection("orders").Find(ctx, bson.M{"userEmail": bson.Regex{Pattern: "^DINE_IN_TABLE_([1-9]|10)$"}, "status": bson.M{"$in": bson.A{"PLACED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"}}})
	if err != nil {
		return Service{}, offline
	}
	defer cur.Close(ctx)
	if cur.All(ctx, &s.Tickets) != nil {
		return Service{}, errors.New("Cannot read the kitchen tickets.")
	}
	identifyTables(s.Tickets)
	s.Bookings, err = activeBookings(ctx, a.db, time.Now().In(india).Format(time.DateOnly))
	if err != nil {
		return Service{}, offline
	}
	return s, nil
}

// Request IDs make a retry safe if the response is lost after MongoDB accepts the order.
func (w *Waiter) Send(table int, requestID string, lines []RequestItem) error {
	a := w.auth
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.authorized() {
		return unauthorized
	}
	if table < 1 || table > 10 {
		return conflict
	}
	return a.place(table, requestID, lines, "", 0)
}
func (a *App) place(table int, requestID string, lines []RequestItem, address string, expected int64) error {
	oid, err := bson.ObjectIDFromHex(requestID)
	if err != nil || oid.IsZero() || len(lines) == 0 || len(lines) > 60 {
		return errors.New("Choose a valid table and 1–60 dishes.")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 7*time.Second)
	defer cancel()
	items := bson.A{}
	var cents int64
	for _, line := range lines {
		id, err := bson.ObjectIDFromHex(line.ID)
		if err != nil || line.Qty < 1 || line.Qty > 50 || len([]rune(line.Note)) > 200 {
			return errors.New("Check quantities and notes.")
		}
		var dish Dish
		err = a.db.Collection("foods").FindOne(ctx, bson.M{"_id": id, "available": bson.M{"$ne": false}}).Decode(&dish)
		if err != nil && !errors.Is(err, mongo.ErrNoDocuments) {
			return offline
		}
		if err != nil || dish.Price != line.Price || dish.Price <= 0 || dish.Price > 100000 {
			return errors.New("Menu changed. Remove the affected dish and add it again.")
		}
		cents += int64(math.Round(dish.Price*100)) * int64(line.Qty)
		items = append(items, bson.D{
			{Key: "id", Value: line.ID}, {Key: "name", Value: dish.Name}, {Key: "qty", Value: line.Qty}, {Key: "price", Value: dish.Price}, {Key: "img", Value: dish.Img}, {Key: "specialInstructions", Value: strings.TrimSpace(line.Note)},
		})
	}
	// Same split tax and rounding as DineInController.
	tax := (cents + 20) / 40
	key := tableKey(table)
	doc := bson.M{"_id": oid, "userEmail": key, "address": "Waiter: " + a.owner, "items": items, "when": time.Now().UTC(), "status": "PLACED", "subtotal": float64(cents) / 100, "gst": float64(tax) / 100, "cgst": float64(tax) / 100, "total": float64(cents+2*tax) / 100, "_class": "com.Javadine.model.Order", "deskTicket": true}
	if table == 0 {
		delivery := int64(0)
		if cents < 50000 {
			delivery = 4000
		}
		if expected != cents+tax*2+delivery {
			return errors.New("Your total has changed. Review your bag.")
		}
		key = a.email
		doc["userEmail"] = key
		doc["address"] = address
		doc["paymentMethod"] = "COD"
		doc["deliveryCharge"] = float64(delivery) / 100
		doc["total"] = float64(expected) / 100
	}
	orders := a.db.Collection("orders")
	_, err = orders.InsertOne(ctx, doc)
	if mongo.IsDuplicateKeyError(err) {
		if orders.FindOne(ctx, bson.M{"_id": oid, "userEmail": key, "deskTicket": true, "items": items, "address": doc["address"]}).Err() == nil {
			return nil
		}
		return conflict
	}
	if err != nil {
		return offline
	}
	return nil
}
func (w *Waiter) Serve(table int, id string) error {
	a := w.auth
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.authorized() {
		return unauthorized
	}
	oid, err := bson.ObjectIDFromHex(id)
	if err != nil || table < 1 || table > 10 {
		return conflict
	}
	return update(a.db.Collection("orders"), bson.M{"_id": oid, "userEmail": tableKey(table), "status": "OUT_FOR_DELIVERY"}, bson.M{"status": "DELIVERED"})
}

// Only receipts actually shown to the waiter can be marked as paid.
func (w *Waiter) Cash(table int, ids []string) error {
	a := w.auth
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.authorized() {
		return unauthorized
	}
	if table < 1 || table > 10 || len(ids) == 0 {
		return conflict
	}
	oids := bson.A{}
	for _, s := range ids {
		oid, err := bson.ObjectIDFromHex(s)
		if err != nil {
			return conflict
		}
		oids = append(oids, oid)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	c := a.db.Collection("orders")
	filter := bson.M{"userEmail": tableKey(table), "status": "DELIVERED", "_id": bson.M{"$in": oids}}
	count, err := c.CountDocuments(ctx, filter)
	if err != nil {
		return offline
	}
	if int(count) != len(ids) {
		return conflict
	}
	r, err := c.UpdateMany(ctx, filter, bson.M{"$set": bson.M{"status": "PAID", "paymentMethod": "CASH", "settledAt": time.Now().UTC()}})
	if err != nil {
		return offline
	}
	if int(r.MatchedCount) != len(ids) {
		return conflict
	}
	return nil
}

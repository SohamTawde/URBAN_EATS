package main

import (
	"context"
	"errors"
	"fmt"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	opt "go.mongodb.org/mongo-driver/v2/mongo/options"
	"strconv"
	"strings"
	"time"
)

var india = time.FixedZone("IST", 19800)
var capacities = []int{2, 2, 4, 4, 4, 6, 6, 8, 8, 12}

func setupBookings(ctx context.Context, db *mongo.Database) error {
	// Each reservation owns three half-hour keys in one atomic document insert.
	_, err := db.Collection("seat_bookings").Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys: bson.D{{Key: "urbanSlots", Value: 1}}, Options: opt.Index().SetUnique(true).SetSparse(true)})
	return err
}
func queryRows[T any](ctx context.Context, db *mongo.Database, name string, filter bson.M, sort string, limit int64) ([]T, error) {
	rows := []T{}
	cur, err := db.Collection(name).Find(ctx, filter, opt.Find().SetSort(bson.D{{Key: sort, Value: -1}}).SetLimit(limit))
	if err != nil {
		return nil, offline
	}
	defer cur.Close(ctx)
	if cur.All(ctx, &rows) != nil {
		return nil, offline
	}
	return rows, nil
}
func activeBookings(ctx context.Context, db *mongo.Database, day string) ([]Booking, error) {
	return queryRows[Booking](ctx, db, "seat_bookings", bson.M{"date": day, "status": bson.M{"$in": bson.A{"ACTIVE", "CONFIRMED"}}}, "time", 0)
}

type activity struct {
	Name     string
	Orders   []Order
	Bookings []Booking
}

func (a *App) history(ctx context.Context) (activity, error) {
	filter := bson.M{"userEmail": a.email}
	orders, err := queryRows[Order](ctx, a.db, "orders", filter, "when", 50)
	if err != nil {
		return activity{}, err
	}
	bookings, err := queryRows[Booking](ctx, a.db, "seat_bookings", filter, "date", 50)
	if err != nil {
		return activity{}, err
	}
	return activity{a.owner, orders, bookings}, nil
}
func slot(day, clock string) (time.Time, error) {
	t, err := time.ParseInLocation("2006-01-02 15:04", day+" "+clock, india)
	now := time.Now().In(india)
	if err != nil || t.Format(time.DateOnly) != day || t.Format("15:04") != clock || t.Minute()%30 != 0 || t.Hour() < 11 || t.Hour() > 21 || !t.After(now) || t.After(now.AddDate(0, 0, 90)) {
		return time.Time{}, errors.New("Pick a future half-hour slot from 11:00 to 21:30 IST within 90 days.")
	}
	return t, nil
}
func optionsFor(ctx context.Context, db *mongo.Database, p payload) (map[int]int, error) {
	t, err := slot(p.Date, p.Time)
	if err != nil {
		return nil, err
	}
	if p.Guests < 1 || p.Guests > 12 {
		return nil, errors.New("Choose 1–12 guests.")
	}
	open := map[int]int{}
	for i, n := range capacities {
		if n >= p.Guests {
			open[i+1] = n
		}
	}
	booked, err := activeBookings(ctx, db, p.Date)
	if err != nil {
		return nil, err
	}
	for _, b := range booked {
		other, e := time.ParseInLocation("2006-01-02 15:04", b.Date+" "+b.Time, india)
		if e == nil && other.Sub(t).Abs() >= 90*time.Minute {
			continue
		}
		for _, s := range b.Seats {
			n, _ := strconv.Atoi(strings.TrimPrefix(strings.Split(s, "-")[0], "T"))
			delete(open, n)
		}
	}
	return open, nil
}
func (a *App) book(ctx context.Context, p payload) error {
	id, err := bson.ObjectIDFromHex(p.ID)
	if err != nil || id.IsZero() {
		return conflict
	}
	col := a.db.Collection("seat_bookings")
	seat := fmt.Sprintf("T%d", p.Table)
	match := bson.M{"_id": id, "userEmail": a.email, "date": p.Date, "time": p.Time, "seats": seat, "guests": p.Guests, "status": "CONFIRMED"}
	if col.FindOne(ctx, match).Err() == nil {
		return nil
	}
	open, err := optionsFor(ctx, a.db, p)
	if err != nil {
		return err
	}
	unavailable := errors.New("This table is unavailable. Choose another table or time.")
	if open[p.Table] == 0 {
		if col.FindOne(ctx, match).Err() == nil {
			return nil
		}
		return unavailable
	}
	t, err := slot(p.Date, p.Time)
	if err != nil {
		return err
	}
	keys := bson.A{}
	for i := 0; i < 3; i++ {
		keys = append(keys, seat+"/"+t.Add(time.Duration(i)*30*time.Minute).Format("20060102-1504"))
	}
	_, err = col.InsertOne(ctx, bson.M{"_id": id, "userEmail": a.email, "bookingType": "TABLE", "date": p.Date, "time": p.Time, "seats": bson.A{seat}, "guests": p.Guests, "status": "CONFIRMED", "urbanSlots": keys, "createdAt": time.Now().UTC(), "_class": "com.Javadine.model.SeatBooking"})
	if mongo.IsDuplicateKeyError(err) {
		if col.FindOne(ctx, match).Err() == nil {
			return nil
		}
		return unavailable
	}
	if err != nil {
		return offline
	}
	return nil
}
func (a *App) cancelBooking(ctx context.Context, p payload) error {
	id, err := bson.ObjectIDFromHex(p.ID)
	if err != nil {
		return conflict
	}
	now := time.Now().In(india)
	day := now.Format(time.DateOnly)
	res, err := a.db.Collection("seat_bookings").UpdateOne(ctx, bson.M{"_id": id, "status": "CONFIRMED", "userEmail": a.email, "urbanSlots": bson.M{"$exists": true}, "$or": bson.A{bson.M{"date": bson.M{"$gt": day}}, bson.M{"date": day, "time": bson.M{"$gt": now.Format("15:04")}}}}, bson.M{"$set": bson.M{"status": "CANCELLED"}, "$unset": bson.M{"urbanSlots": ""}})
	if err != nil {
		return offline
	}
	if res.MatchedCount != 1 {
		return conflict
	}
	return nil
}

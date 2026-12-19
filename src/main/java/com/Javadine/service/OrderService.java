package com.Javadine.service;

import com.Javadine.model.Order;
import com.Javadine.repository.OrderRepository;
import org.springframework.stereotype.Service;

import java.util.*;
import com.Javadine.repository.FoodRepository;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import java.util.Optional;

@Service
public class OrderService {
    private final OrderRepository repo;

    private final FoodRepository foods;
    private final MongoTemplate mongo;

    public OrderService(OrderRepository repo, FoodRepository foods, MongoTemplate mongo) {
        this.foods = foods;
        this.mongo = mongo;
        this.repo = repo;
    }

    public Order createOrder(Order order) {
        return repo.insert(order);
    }

    public List<Order> listAll() {
        return repo.findAllByOrderByWhenDesc();
    }

    public List<Order> listForUser(String email) {
        return repo.findByUserEmailOrderByWhenDesc(email);
    }

    public Optional<Order> findById(String id) {
        return repo.findById(id);
    }

    public Order update(Order order) {
        return repo.save(order);
    }

    // The current Razorpay checkout uses test keys. Never settle online payments in deployed mode.
    public static boolean localTestPayments() {
        return !Boolean.parseBoolean(System.getenv("URBAN_PRODUCTION")) &&
                System.getenv("URBAN_WEB_ORIGIN")==null && System.getenv("URBAN_BIND")==null;
    }

    // Keep the table-service choices aligned with ADDON_REGISTRY in waiter.js.
    private Map<String, Double> tableOptions(String label) {
        String key = label.toLowerCase(Locale.ROOT);
        if (key.matches(".*(pizza|margherita|pepperoni).*"))
            return Map.of("Thin Crust",0d,"Cheese Burst",80d,"Extra Cheese",40d,"Jalapenos",25d);
        if (key.matches(".*(burger|slider).*"))
            return Map.of("Double Patty",90d,"Extra Cheese Slice",20d,"Crispy Bacon",60d);
        if (key.contains("pasta")) return Map.of("Add Garlic Bread (2pcs)",45d,"Extra Sauce",30d);
        if (key.matches(".*(shake|coffee|tea|coke|beverage|drink).*"))
            return Map.of("Regular",0d,"Large (+\u20b940)",40d,"No Ice",0d);
        return Map.of();
    }

    public void prepare(Order order, boolean table) {
        order.setId(null);
        order.setStatus(table ? "PLACED" : "Pending");
        if (order.getItems()==null || order.getItems().isEmpty() || order.getItems().size()>100 ||
            order.getAddress()==null || order.getAddress().length()>1000 ||
            (order.getSpecialInstructions()!=null && order.getSpecialInstructions().length()>1000))
            throw new IllegalArgumentException();
        if (table) {
            order.setPaymentMethod(null);
            order.setCoinsEarned(0);
            order.setCoinsRedeemed(0);
            order.setCouponCode(null);
            order.setDeliveryCharge(0);
            order.setDiscountFromCoins(0);
            order.setDiscountFromCoupon(0);
        } else {
            if (order.getPaymentMethod()==null) order.setPaymentMethod("CASH");
            if (!Set.of("COD","CASH","UPI","RAZORPAY").contains(order.getPaymentMethod()) ||
                order.getCoinsRedeemed()<0) throw new IllegalArgumentException();
        }
        for (var item: order.getItems()) {
            if (item==null || item.getId()==null || item.getQty()<1 || item.getQty()>100 ||
                (item.getSpecialInstructions()!=null && item.getSpecialInstructions().length()>1000))
                throw new IllegalArgumentException();
            var food = foods.findById(item.getId()).orElseThrow(IllegalArgumentException::new);
            if (!food.isAvailable() || !Double.isFinite(food.getPrice()) || food.getPrice()<0)
                throw new IllegalArgumentException();
            Map<String,Double> options = new HashMap<>();
            if (table) options.putAll(tableOptions(food.getName()+" "+food.getCategory()));
            else if (food.getCustomizations()!=null)
                for (var c: food.getCustomizations()) options.put(c.getName(),c.getPrice());
            double extras=0;
            if (item.getSelectedCustomizations()!=null) {
                for (String label: item.getSelectedCustomizations()) {
                    Double value=options.remove(label);
                    if (value==null || !Double.isFinite(value) || value<0) throw new IllegalArgumentException();
                    extras+=value;
                }
            }
            item.setPrice(food.getPrice() + (table ? extras : 0));
            item.setCustomizationTotal(table ? 0 : extras);
            item.setImg(food.getImg());
            item.setName(food.getName());
        }
    }

    public Order transition(Order order, String status) {
        var condition = Criteria.where("_id").is(order.getId()).and("status").is(order.getStatus())
                .and("userEmail").is(order.getUserEmail());
        return mongo.findAndModify(Query.query(condition),new Update().set("status",status),
            FindAndModifyOptions.options().returnNew(true),Order.class);
    }
}

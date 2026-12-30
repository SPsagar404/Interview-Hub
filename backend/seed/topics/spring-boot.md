# Spring Boot

### DOMAIN | backend-engineer, software-engineer | What does @SpringBootApplication do, and how does auto-configuration decide what to create?

It is three annotations in one:

- `@SpringBootConfiguration`: this class can define beans.
- `@ComponentScan`: find components in this package and the ones below it.
- `@EnableAutoConfiguration`: set up what the project seems to need.

Auto-configuration is a list of ordinary configuration classes with conditions on them. If a database driver is on the classpath and you have not made your own `DataSource`, Spring Boot makes one. If you have, it steps back.

```java
@AutoConfiguration
@ConditionalOnClass(SmsClient.class)
public class SmsAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean // your own bean always wins
    @ConditionalOnProperty("sms.api-key")
    SmsClient smsClient(@Value("${sms.api-key}") String key) {
        return new SmsClient(key);
    }
}
```

A library lists such a class in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`.

**To see what happened,** start the program with `--debug`. The report lists each condition and why it matched or did not.

**Usual mistake:** putting the main class in a deep package. Components outside that package are not found, and you get "required a bean of type … that could not be found". Keep the main class in the top package.

### DOMAIN | backend-engineer, software-engineer | A method marked @Transactional threw an exception, but the data was still saved. What are the likely causes?

`@Transactional` works through a proxy. Spring wraps your bean, and the wrapper starts and ends the transaction. That explains most of the surprises.

- **A checked exception.** By default only `RuntimeException` and `Error` roll back. An `IOException` commits.
- **A call from the same class.** `this.save()` does not go through the proxy, so no transaction starts.
- **The exception was caught** inside the method, so the proxy never saw it.
- **A private method**, which the proxy cannot wrap.
- **Another thread.** A transaction belongs to one thread, so work in `@Async` is separate.

```java
@Service
public class OrderService {
    private final OrderRepository orders;
    private final PaymentRecorder payments; // a separate bean, so the proxy is used

    OrderService(OrderRepository orders, PaymentRecorder payments) {
        this.orders = orders;
        this.payments = payments;
    }

    @Transactional(rollbackFor = Exception.class) // checked exceptions as well
    public void place(Order order) throws PaymentException {
        orders.save(order);
        payments.record(order); // throws: both writes are undone
    }
}
```

**Worth adding:** do not call other services inside a transaction. It holds a database connection while it waits, and a rollback cannot undo an email or a charge. Save the intent in the same transaction and send it afterwards, which is known as the outbox pattern.

**How to check:** set `logging.level.org.springframework.transaction=TRACE` and see where the transaction starts and ends.

### DOMAIN | backend-engineer, software-engineer | Why is constructor injection preferred over field injection?

With constructor injection, the object cannot exist without what it needs.

- Fields can be `final`, so they never change.
- A test can call `new PriceService(fakeRates)`. There is no need to start Spring or use reflection.
- Two beans that need each other fail when the program starts, not later.
- A constructor with nine parameters tells you that the class does too much. Nine annotated fields hide it.

```java
@Service
public class PriceService {
    private final RateClient rates;

    // With one constructor, @Autowired is not needed.
    public PriceService(RateClient rates) {
        this.rates = rates;
    }

    public long inPaise(long usdCents) {
        return Math.round(usdCents * rates.usdToInr());
    }
}

class PriceServiceTest {
    @Test
    void convertsToPaise() {
        var service = new PriceService(() -> 80.0); // RateClient has one method
        assertEquals(8000, service.inPaise(100));
    }
}
```

When two beans have the same type, name the one you want with `@Qualifier`, or mark a default with `@Primary`.

For a dependency that is really optional, take an `ObjectProvider<RateClient>` in the constructor and ask it for the bean when needed.

**Usual mistake:** fixing a circular dependency with `@Lazy`. It hides the problem. Usually both classes need a third one that holds the shared part.

### PAIR_PROGRAMMING | backend-engineer, software-engineer | Make this REST API return consistent errors without a try and catch in every controller.

Use one class with `@RestControllerAdvice`. It catches exceptions from every controller and turns them into responses. `ProblemDetail` is Spring's built-in type for the standard error format, RFC 9457.

```java
@RestControllerAdvice
public class ApiErrors {
    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail notFound(OrderNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalid(MethodArgumentNotValidException e) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Some fields are not valid.");
        var fields = new LinkedHashMap<String, String>();
        for (var error : e.getBindingResult().getFieldErrors()) fields.putIfAbsent(error.getField(), error.getDefaultMessage());
        problem.setProperty("fields", fields);
        return problem;
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> unexpected(Exception e) {
        // Spring's own errors, such as 405, already know their status.
        if (e instanceof ErrorResponse known) return ResponseEntity.status(known.getStatusCode()).body(known.getBody());
        log.error("Unexpected error", e); // the details go to the log, not to the caller
        return ResponseEntity.internalServerError()
            .body(ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong."));
    }
}
```

The most specific handler wins, so the last one catches only what is left.

**What a good answer covers:**

- Never return a stack trace or a database message. It helps attackers and confuses users.
- Use the right status: 400 for bad input, 404 for missing, 409 for a conflict, 500 for your own fault.
- Validation runs only if the parameter has `@Valid`.

**Usual mistake:** returning 200 with an `error` field. Clients, caches and monitoring all read the status code.

### DOMAIN | backend-engineer, software-engineer | A page that lists 50 orders runs 51 SQL queries. What is happening, and how do you fix it?

This is the N+1 problem. One query loads the orders. Then each order loads its customer when your code first touches it, which adds 50 more.

It hides well: it is quick on a laptop with five rows and slow in production.

```java
public interface OrderRepository extends JpaRepository<Order, Long> {

    // One query with a join
    @Query("select o from Order o join fetch o.customer where o.status = :status")
    List<Order> findWithCustomer(@Param("status") Status status);

    // The same idea, without writing the query
    @EntityGraph(attributePaths = "customer")
    List<Order> findByStatus(Status status);

    // Often the best for a list page: read only the columns you show
    @Query("select new com.example.OrderRow(o.id, o.total, c.name) from Order o join o.customer c")
    Page<OrderRow> findRows(Pageable page);
}
```

- For collections, set `hibernate.default_batch_fetch_size=50`. Hibernate then loads them in groups with one `IN` query.
- To notice it early, log the SQL in tests, or count the queries and fail the test when there are too many.

**Usual mistake 1:** switching the relation to `EAGER`. It then loads everywhere, even where you do not need it, and query methods can still run N+1 queries.

**Usual mistake 2:** `join fetch` on a collection together with paging. Hibernate loads every row and cuts the page in memory. Fetch a page of ids first, then the details for those ids.

### DOMAIN | backend-engineer, software-engineer | Spring beans are singletons by default. Is a singleton bean safe to use from many threads?

Not automatically. Singleton means one object for each application context, shared by every request. Spring adds no locking. The bean is safe only if it holds no data that changes.

Most services are safe because their fields are `final` and point to other safe beans. Local variables are never shared, so they are always fine.

```java
@Service
public class ReportService {
    private String currentUser; // wrong: every request shares this field

    public String build(String user) {
        currentUser = user;            // request A writes "asha"
        return render(currentUser);    // request B may have written "ravi" by now
    }

    public String buildSafely(String user) {
        return render(user); // right: pass it as a parameter
    }

    private String render(String user) { return "Report for " + user; }
}
```

Other scopes:

- `prototype`: a new object each time it is asked for. Spring does not call its destroy method.
- `request` and `session`: one for each web request or user session.

For a counter, use `AtomicLong` or, better, a metrics library. For a shared map, use `ConcurrentHashMap` or a proper cache.

**Usual mistake:** injecting a `prototype` bean into a singleton and expecting a new one each time. It is injected once, so you keep the same object. Inject an `ObjectProvider` and call `getObject()`.

**Remember:** with several copies of your service running, a field is not shared between them. Shared state belongs in a database or in Redis.

### SYSTEM_DESIGN | backend-engineer, software-engineer | How would you secure a REST API with tokens in Spring Security?

Let the login service issue short-lived signed tokens, and let the API only check them. Do not write your own token filter. Spring's resource server support already checks the signature, the expiry and the issuer.

```java
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .csrf(csrf -> csrf.disable()) // safe only because no cookie is used to sign in
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/health", "/public/**").permitAll()
                .requestMatchers("/admin/**").hasAuthority("SCOPE_admin")
                .anyRequest().authenticated()) // closed unless opened above
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
            .build();
    }
}
```

The issuer's address goes in `spring.security.oauth2.resourceserver.jwt.issuer-uri`.

A valid token tells you who is calling, not what they may see. Check ownership as well, or anyone can read another person's order by changing the id:

```java
@PreAuthorize("@orderAccess.isOwner(#id, authentication.name)")
public Order get(Long id) { return orders.findById(id).orElseThrow(OrderNotFoundException::new); }
```

**The main trade-off:** a signed token stays valid until it expires, so you cannot simply cancel it. Keep access tokens to about 15 minutes, and use a refresh token that you store and can revoke.

**Usual mistakes:** putting personal data in the token, which anyone holding it can read; and keeping it in `localStorage`, where any script on the page can take it.

### SYSTEM_DESIGN | backend-engineer, software-engineer | Your service calls another service that has become slow. How do you stop it from taking yours down too?

Without a time limit, each request holds a thread while it waits. Soon every thread is waiting, and even pages that do not need the slow service stop working.

Build protection in this order:

- **Timeouts**, on connecting and on reading. This matters most, and the default may be to wait for ever.
- **A limit on calls at the same time**, so one slow service cannot use every thread.
- **A circuit breaker**, which stops calling after many failures and tries again later.
- **A fallback**, such as an older cached value, where that is acceptable.
- **Retries last**, only for calls that are safe to repeat, with a growing and random delay.

```java
@Configuration
class RatesConfig {
    @Bean
    RestClient ratesClient(RestClient.Builder builder) {
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofMillis(500));
        requests.setReadTimeout(Duration.ofSeconds(2));
        return builder.baseUrl("https://rates.example.com").requestFactory(requests).build();
    }
}

@Service
class Rates {
    private final RestClient client;
    private volatile Rate last = Rate.DEFAULT;

    Rates(RestClient ratesClient) { this.client = ratesClient; }

    @CircuitBreaker(name = "rates", fallbackMethod = "lastKnown") // from Resilience4j
    public Rate today() {
        last = client.get().uri("/today").retrieve().body(Rate.class);
        return last;
    }

    Rate lastKnown(Throwable error) { return last; }
}
```

**Usual mistake:** adding retries first. Three attempts from every caller triple the traffic to a service that is already struggling.

**Worth adding:** virtual threads make waiting cheap, but they do not remove the need for limits. Connections and the other service still run out.

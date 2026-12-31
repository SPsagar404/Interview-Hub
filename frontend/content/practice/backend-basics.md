# Backend and API interview questions
topic: Spring Boot
kind: Questions
about: Safe queries, ORM, DTOs, status codes and measuring an API, with code for each.
checked: The plain Java was run on Java 21, and the Spring code was compiled against Spring Boot 3.5. The Dockerfile was not built.

### What is a parameterised query, and why use PreparedStatement?

The SQL and the values travel separately. The database reads the SQL first and treats each value only as data, so a value can never become part of the command.

If you join text together, a visitor can write SQL for you:

```java
String input = "x' OR '1'='1";
System.out.println("SELECT * FROM users WHERE email = '" + input + "'"); // SELECT * FROM users WHERE email = 'x' OR '1'='1'
```

That returns every user. The safe way:

```java
Optional<String> findName(Connection db, String email) throws SQLException {
    try (PreparedStatement ps = db.prepareStatement("SELECT name FROM users WHERE email = ?")) {
        ps.setString(1, email);
        try (ResultSet rs = ps.executeQuery()) {
            return rs.next() ? Optional.of(rs.getString("name")) : Optional.empty();
        }
    }
}
```

The database can also reuse its plan for the query, which saves time.

**Watch out:** `?` works only for values. A table name or a sort column cannot be a parameter, so check it against a fixed list.

### What is an ORM, and what does it cost you?

An object-relational mapper turns rows into objects and changes to objects into SQL. In Java the standard is JPA, and Hibernate is the usual implementation.

```java
@Entity
class Customer {
    @Id @GeneratedValue Long id;
    @Column(nullable = false, unique = true) String email;
    @OneToMany(mappedBy = "customer") List<Invoice> invoices = new ArrayList<>();
}

@Entity
class Invoice {
    @Id @GeneratedValue Long id;
    @ManyToOne(fetch = FetchType.LAZY) Customer customer;
}

interface CustomerRepository extends JpaRepository<Customer, Long> {
    Optional<Customer> findByEmail(String email);
}
```

**You gain** less repeated code, change tracking and safe parameters.

**You pay** with SQL you do not see. The best-known problem is N+1 queries: one for the list, then one more for each row.

**A good answer ends with** when not to use it: for reports and bulk updates, plain SQL is clearer and faster.

### Should a REST API return database entities directly?

No. Return a separate object, a DTO, with only what the client needs.

- An entity may hold things you must not show, such as a password hash.
- A renamed column would break every client.
- Two entities that point to each other can loop for ever when they become JSON.

```java
record User(long id, String email, String passwordHash) {}
record UserView(long id, String email) {
    static UserView of(User u) { return new UserView(u.id(), u.email()); }
}
System.out.println(UserView.of(new User(1, "asha@example.com", "$2a$10$..."))); // UserView[id=1, email=asha@example.com]
```

**It matters for input too.** If a request fills an entity, a visitor can add `"admin": true` and you may save it. That is called mass assignment.

### Can a @RestController return HTML?

Yes. `@RestController` means that the returned value is the body of the response. Say that the body is HTML, and the browser shows it as a page.

```java
@RestController
class StatusPage {
    @GetMapping(value = "/status", produces = MediaType.TEXT_HTML_VALUE)
    String status() {
        return "<h1>All systems working</h1>";
    }
}
```

For real pages, use `@Controller` and return the name of a template. The template engine also escapes values for you.

**Usual mistake:** putting text from a user into that string. It lets them run a script on your page, which is called cross-site scripting.

### Which HTTP status codes should you know?

| Code | Meaning | Use it when |
| 200 | OK | It worked |
| 201 | Created | Something new was made |
| 204 | No content | It worked, and there is nothing to send |
| 400 | Bad request | The input is wrong |
| 401 | Unauthorised | We do not know who you are |
| 403 | Forbidden | We know you, and you may not do this |
| 404 | Not found | It does not exist, or you may not know that it does |
| 409 | Conflict | It clashes with the current state |
| 429 | Too many requests | Slow down |
| 500 | Server error | Our fault |
| 503 | Unavailable | Down for now, try later |

```java
boolean worthRetrying(int status) { return status == 429 || status == 502 || status == 503 || status == 504; }
System.out.println(worthRetrying(503) + " " + worthRetrying(400)); // true false
```

**The usual trap** is 401 and 403. Signing in can fix a 401. It does not fix a 403.

### How would you find out which API is slow, and who calls it?

Measure every request in one place. A filter runs around all of them, so no controller has to change.

```java
@Component
class AuditFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger("audit");

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        long start = System.nanoTime();
        try {
            chain.doFilter(req, res);
        } finally {
            long ms = (System.nanoTime() - start) / 1_000_000;
            String user = req.getUserPrincipal() == null ? "-" : req.getUserPrincipal().getName();
            log.info("method={} path={} status={} ms={} user={}", req.getMethod(), req.getRequestURI(), res.getStatus(), ms, user);
        }
    }
}
```

- For numbers over time, use Micrometer, which comes with Spring Boot Actuator. Look at the slowest 5%, not the average.
- Do not log passwords, tokens or request bodies.
- Do not write each line to your main database while the request waits. You would slow down what you are measuring.

**To find the cause** of one slow request, use tracing. It shows how long each query and each outside call took.

### How do you write a Dockerfile for a Java application?

Build in one image and run in a smaller one. The final image then has no compiler and no source code.

```dockerfile
FROM eclipse-temurin:17-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -q dependency:go-offline
COPY src src
RUN ./mvnw -q package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
RUN useradd --system app
USER app
COPY --from=build /app/target/*.jar app.jar
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
```

- `pom.xml` is copied before the source, so libraries are downloaded again only when it changes.
- It does not run as root.
- The heap follows the memory limit of the container.

**Usual mistake:** copying a `.env` file or a password into the image. Anyone who has the image can read it. Pass secrets when the container starts.

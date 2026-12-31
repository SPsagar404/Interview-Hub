# Test automation interview questions
topic: Testing
kind: Questions
about: Selenium errors and screenshots, tests that fail at random, and checking an API against its database.
checked: The plain Java was run on Java 21. The Selenium and Spring code was compiled, but not run.

### Which exceptions have you seen in Selenium, and how did you fix them?

| Exception | Cause | Fix |
| `NoSuchElementException` | Wrong locator, not loaded yet, or inside a frame | Wait for it, and check the frame |
| `StaleElementReferenceException` | The page drew the element again after you found it | Find it again just before use |
| `ElementClickInterceptedException` | A banner or loader covers it | Wait until the cover is gone |
| `ElementNotInteractableException` | It exists but is hidden | Wait until it is visible |
| `TimeoutException` | A wait ended without success | Check the condition, then the page |

Most of them are timing problems, and one habit prevents most: wait for the state you need.

```java
class CartPage {
    private final WebDriver driver;
    private final WebDriverWait wait;

    CartPage(WebDriver driver) {
        this.driver = driver;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    void pay() {
        wait.until(ExpectedConditions.invisibilityOfElementLocated(By.cssSelector(".loader")));
        wait.until(ExpectedConditions.elementToBeClickable(By.id("pay"))).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.id("receipt")));
    }
}
```

It keeps the locator, not the element, so there is nothing that can go stale.

**In the interview,** do not only list names. Tell one real case: what you saw, how you found the cause, what you changed.

**Avoid** clicking with JavaScript to get past an error. A real person could not click there either, so the test may hide a bug.

### Write Selenium code to take a screenshot

`TakesScreenshot` saves the visible part of the page. An element has the same method.

```java
class Screenshots {
    static Path save(TakesScreenshot source, String name) throws IOException {
        Path file = Path.of("target", "screenshots", name.replaceAll("[^\\w-]", "_") + ".png");
        Files.createDirectories(file.getParent());
        return Files.write(file, source.getScreenshotAs(OutputType.BYTES));
    }

    public static void main(String[] args) throws IOException {
        WebDriver driver = new ChromeDriver();
        try {
            driver.get("https://example.com");
            save((TakesScreenshot) driver, "whole window");
            save(driver.findElement(By.tagName("h1")), "heading");
        } finally {
            driver.quit();
        }
    }
}
```

- The name is cleaned, because a test name may contain characters that a file name cannot.
- `quit()` is in `finally`. Otherwise a failed test leaves a browser open.

**The useful version takes one only when a test fails.** Put it in a JUnit extension or a TestNG listener, and add the page address and the browser log.

**For the whole page,** Firefox has `getFullPageScreenshotAs`. In Chrome, use its DevTools protocol.

**Careful:** screenshots can show personal data. Use test accounts, and delete old pictures.

### How do you handle flaky tests?

A flaky test passes and fails with the same code. It is dangerous, because people stop believing red results.

**Find the cause.** It is nearly always one of these:

- **Time:** a fixed `sleep` that is sometimes too short.
- **Shared data:** two tests use the same user, or one needs another to run first.
- **Outside systems:** a real payment or mail service.
- **The clock:** a test that fails at midnight or in another time zone.
- **A real bug** in the application. Check this before you blame the test.

Replace fixed sleeps with a wait that ends as soon as the condition is true:

```java
boolean waitUntil(BooleanSupplier done, int timeoutMs) throws InterruptedException {
    long end = System.nanoTime() + timeoutMs * 1_000_000L;
    while (System.nanoTime() < end) {
        if (done.getAsBoolean()) return true;
        Thread.sleep(10);
    }
    return done.getAsBoolean();
}
AtomicInteger saved = new AtomicInteger();
new Thread(() -> saved.set(1)).start();
System.out.println(waitUntil(() -> saved.get() == 1, 2000)); // true
System.out.println(waitUntil(() -> saved.get() == 2, 50)); // false
```

**What I do with one**

- Run it 50 times alone, then with the others in random order. This shows whether it is timing or shared data.
- Move it out of the blocking set the same day, with a ticket, a name and a date.
- Fix it or delete it. A test that stays outside for months protects nothing.

**About automatic retries:** they are fine if you count and report them. Hidden retries can hide a real bug that one user in twenty meets.

### How do you check an API response against the database?

Create your own data, call the API, read the row directly, and compare field by field.

```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class OrderApiTest {
    record OrderView(long id, String status, BigDecimal total) {}
    @Autowired TestRestTemplate http;
    @Autowired JdbcTemplate db;

    @Test
    void createdOrderIsSaved() {
        var response = http.postForEntity("/orders", Map.of("sku", "TEA-1", "quantity", 2), OrderView.class);
        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        OrderView order = Objects.requireNonNull(response.getBody());

        Map<String, Object> row = db.queryForMap("SELECT status, total FROM orders WHERE id = ?", order.id());
        assertEquals(row.get("status"), order.status());
        assertEquals(0, order.total().compareTo((BigDecimal) row.get("total")));
    }
}
```

Money is compared with `compareTo`, because `equals` says that `10.0` and `10.00` are different.

**Check the other direction too**

- After a rejected request, nothing was saved.
- Sending the same request twice does not make two orders.
- Hidden fields, such as a password hash, are not in the response.

**Usual differences that are not bugs:** time zones, rounding, and `null` against a missing field. Agree on the rule, then test the rule.

**Do not do this in every test.** Tests that know the tables break when a column is renamed. A few such tests are enough. For the rest, create through the API and read through the API.

### Which tests do you write at each level, and what do you mock?

Many small tests, fewer that use real parts, and a few through the browser. The higher the level, the slower the test and the harder it is to find the cause.

| Level | Tests | Real parts |
| Unit | Rules and calculations | None |
| Integration | Queries, HTTP, messages | A real database in a container |
| End to end | The three or four most important journeys | Everything |

**Mock what you do not own and cannot run,** such as a bank. Do not mock your own database: a mocked query always works, even when the SQL is wrong.

A hand-written fake is often clearer than a mocking library:

```java
interface Bank { boolean charge(String card, int amount); }
class Checkout {
    final Bank bank;
    Checkout(Bank bank) { this.bank = bank; }
    String pay(String card, int amount) {
        if (amount <= 0) return "nothing to pay";
        return bank.charge(card, amount) ? "paid" : "declined";
    }
}
List<Integer> charged = new ArrayList<>();
Bank fake = (card, amount) -> { charged.add(amount); return !card.equals("bad"); };
Checkout c = new Checkout(fake);
System.out.println(c.pay("good", 500) + ", " + c.pay("bad", 500) + ", " + c.pay("good", 0)); // paid, declined, nothing to pay
System.out.println(charged); // [500, 500]
```

The last line proves that the bank was not called for an amount of zero.

**Usual mistake:** checking how the code works inside, such as "this method was called twice". Such tests break with every clean-up. Check the result.

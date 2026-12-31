# Networking, Kubernetes and Terraform interview questions
topic: DevOps and networking
kind: Questions
about: Load balancers, HTTPS and DNS, containers that keep restarting, and Terraform state.
checked: The Python code was run on Python 3.12. The Kubernetes and Terraform examples were not run.

### What is the difference between a Layer 4 and a Layer 7 load balancer?

Layer 4 sees only addresses and ports. It picks a server for a connection and passes the bytes on. Layer 7 reads the HTTP request, so it can choose by path, header or cookie.

| | Layer 4 | Layer 7 |
| Sees | IP address and port | Path, headers, cookies |
| Speed | Faster, less work | A little slower |
| HTTPS | Usually passes it through | Usually opens it |
| Good for | Databases, games, any TCP | Websites and APIs |
| On AWS | Network Load Balancer | Application Load Balancer |

```python
import zlib

servers = ["s1", "s2", "s3"]

def layer4(client_ip, client_port):
    return servers[zlib.crc32(f"{client_ip}:{client_port}".encode()) % len(servers)]

def layer7(path):
    return "image-servers" if path.startswith("/images/") else "api-servers"

print(layer4("10.0.0.5", 5001) == layer4("10.0.0.5", 5001))  # True
print(layer7("/images/cat.png"), layer7("/orders"))  # image-servers api-servers
```

**A trap:** HTTP/2 and gRPC send many requests over one long connection. A Layer 4 balancer sends that whole connection to one server, so the load is uneven. Layer 7 can spread the requests.

**Large sites use both:** Layer 4 in front to take the traffic, Layer 7 behind it to route it.

**About scaling:** adding servers behind a balancer works only if they keep no state. Sessions belong in a shared store.

### What does HTTPS protect, and what does the TLS handshake do?

It gives three things: nobody on the way can **read** the data, nobody can **change** it unseen, and you know that you reached the owner of that **domain**.

It does not hide which site you visit. The IP address is visible, and usually the domain name too. It also says nothing about whether the site is honest.

**The handshake in TLS 1.3**

- The browser says which methods it knows and sends half of a key exchange.
- The server sends its half and its certificate, and signs to prove that it owns the certificate's private key.
- The browser checks the certificate: right name, not expired, signed by someone it trusts.
- Both now work out the same secret key. All data after that uses fast symmetric encryption.

This takes one round trip. TLS 1.2 needed two.

The checks are on by default. The dangerous thing is to turn them off:

```python
import ssl

safe = ssl.create_default_context()
print(safe.check_hostname, safe.verify_mode == ssl.CERT_REQUIRED)  # True True
safe.minimum_version = ssl.TLSVersion.TLSv1_2
print(safe.minimum_version.name)  # TLSv1_2
```

**Usual mistake:** turning off certificate checks to make an error go away. The traffic is still encrypted, but perhaps to an attacker.

**Worth adding:** the exchange uses new keys each time. If somebody steals the server's private key later, they still cannot read old traffic. This is called forward secrecy.

### What is DNS, and where are its answers cached?

DNS turns a name into an address. Your computer asks a resolver, usually run by your internet provider or a public one. If the resolver does not know, it asks a root server, then the server for `.com`, then the server of the domain itself.

**Answers are cached in**

- the browser
- the operating system
- sometimes the office or home router
- the resolver, which is shared by many people

Each answer has a TTL, the number of seconds it may be kept.

```python
class Cache:
    def __init__(self, lookup):
        self.lookup, self.saved, self.asked = lookup, {}, 0

    def resolve(self, name, now):
        if name not in self.saved or now >= self.saved[name][1]:
            self.asked += 1
            address, ttl = self.lookup(name)
            self.saved[name] = (address, now + ttl)
        return self.saved[name][0]

records = {"shop.example": ("192.0.2.1", 300)}
dns = Cache(records.get)
dns.resolve("shop.example", 0)
records["shop.example"] = ("192.0.2.9", 300)
print(dns.resolve("shop.example", 299))  # 192.0.2.1
print(dns.resolve("shop.example", 300), dns.asked)  # 192.0.2.9 2
```

**Moving a site:** lower the TTL to 60 seconds, wait until the old TTL has passed, change the address, and keep the old server running for a while. Some programs keep answers longer than they should.

**Records to know:** `A` for IPv4, `AAAA` for IPv6, `CNAME` for another name, `MX` for mail, `TXT` for proofs such as SPF.

### Should Kubernetes restart the container?

Only if a restart would help. Kubernetes asks three different questions:

| Probe | Question | If it fails |
| Startup | Has it finished starting? | Other probes wait. Restart when time runs out |
| Liveness | Is it stuck for good? | Restart the container |
| Readiness | Can it take requests now? | Send no traffic, and do not restart |

A program that hangs needs a restart. A program whose database is down does not: a restart will not bring the database back, and it makes things worse.

```yaml
startupProbe:
  httpGet: { path: /health/live, port: 8080 }
  periodSeconds: 5
  failureThreshold: 30
livenessProbe:
  httpGet: { path: /health/live, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3
readinessProbe:
  httpGet: { path: /health/ready, port: 8080 }
  periodSeconds: 5
```

The application has up to 150 seconds to start. After that, about 30 seconds without an answer means a restart.

**The mistake to name:** checking the database in the liveness probe. When the database is slow, every copy restarts at the same moment, and a small problem becomes a full outage. Check only the program itself there. Check the database in readiness, and even there with care, because all copies may leave together.

In Spring Boot, the ready-made paths are `/actuator/health/liveness` and `/actuator/health/readiness`.

### A container keeps restarting. How do you find the cause?

`CrashLoopBackOff` is not the cause. It means that the container stops again and again, and Kubernetes waits longer each time. Go in this order:

```bash
kubectl get pods                              # how many restarts?
kubectl describe pod shop-7d9f                # last state, exit code, events
kubectl logs shop-7d9f --previous             # what it said before it died
kubectl get events --sort-by=.lastTimestamp
kubectl rollout undo deployment/shop          # if it began with a release
```

`--previous` matters most. Without it you see the new container, which has not failed yet.

**The exit code points to the cause**

| Code | Usually means |
| 0 | The program finished. It is a job, not a server, or it runs in the background |
| 1 | The program failed. Read the log: a missing setting, no database |
| 126 or 127 | The start command cannot run or does not exist |
| 137 | Killed. With reason `OOMKilled`, it used too much memory |
| 143 | It was asked to stop, often after a failed liveness probe |

If it dies too fast to look inside, start a copy with another command: `kubectl debug shop-7d9f -it --copy-to=shop-debug --container=shop -- sh`.

**For 137 in Java:** the heap is not the only memory. Threads and libraries need some too, so leave about 25% free.

**In an outage, go back to the last good version first,** then look for the cause.

### What is Terraform state locking, and why do you need it?

Terraform keeps a state file that connects your code to the real resources. If two people run `apply` together, both read the same state and both write it. One result is lost, and Terraform forgets resources that exist.

A lock allows one at a time. The second person gets an error that says who holds the lock.

```hcl
terraform {
  required_version = ">= 1.11"
  backend "s3" {
    bucket       = "example-terraform-state"
    key          = "prod/network.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

`use_lockfile` keeps the lock in S3 itself. Older projects use a DynamoDB table for this, which is now deprecated.

**If a lock stays after a crash**

- Read the error. It shows who made the lock and when.
- Ask that person, and check that no pipeline is still running.
- Only then run `terraform force-unlock` with the id. If the other run is alive, you break the state.

**Also say**

- The state can contain passwords in plain text. Encrypt it, limit who may read it, and never commit it to git.
- Turn on versioning for the bucket, so you can go back.
- Use a separate state for each environment. The lock is then shorter, and a mistake in test cannot touch production.

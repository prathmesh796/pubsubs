# pubsubs

A TypeScript + Express backend that implements the **Publisher-Subscriber (Pub/Sub)** messaging pattern, backed by **Redis** for persistent state management.

---

## What is the Publisher-Subscriber Pattern?

The **Publisher-Subscriber (Pub/Sub)** pattern is a messaging paradigm used extensively in backend systems to achieve **loose coupling** between components. Instead of services communicating directly with one another, they exchange messages through a shared **topic** (also called a channel or event).

- **Publishers** emit messages to a named topic without knowing who will receive them.
- **Subscribers** register interest in one or more topics and receive messages posted to those topics.
- A **broker** (like Redis, Kafka, or RabbitMQ) sits in the middle, routing messages from publishers to all registered subscribers.

### Why use Pub/Sub in backends?

| Benefit | Description |
|---|---|
| **Decoupling** | Publishers and subscribers are independent; neither needs to know about the other. |
| **Scalability** | Multiple subscribers can consume the same event simultaneously without blocking the publisher. |
| **Flexibility** | New subscribers can be added without modifying publisher logic. |
| **Resilience** | Brokers can queue or persist messages so subscribers can process them when ready. |

### Common use cases

- Real-time notifications (chat, alerts, live feeds)
- Event-driven microservices (order processing, payment events)
- Cache invalidation across distributed nodes
- Log aggregation and monitoring pipelines

---

## Architecture Overview

```
Client (HTTP)
     │
     ▼
┌─────────────┐   subscribe / unsubscribe   ┌─────────────────┐
│  Express    │ ──────────────────────────► │  pubsubManager  │
│  REST API   │                             │  (Singleton)    │
└─────────────┘                             └────────┬────────┘
                                                     │
                                     ┌───────────────┴───────────────┐
                                     │                               │
                              ┌──────▼──────┐                ┌───────▼──────┐
                              │  In-Memory  │                │    Redis     │
                              │    Map      │                │    Sets      │
                              │  (fast I/O) │                │ (persistent) │
                              └─────────────┘                └──────────────┘
```

Messages published to a topic are fanned out to every subscriber registered to that topic.

---

## Implementation in This Repo

### Technology Stack

| Technology | Role |
|---|---|
| **TypeScript** | Type-safe language for the entire codebase |
| **Express 5** | HTTP server exposing the Pub/Sub REST API |
| **Redis (`redis` npm package)** | Persistent storage of subscriber sets using Redis native Set commands |

---

### `pubsubManager` — The Core Singleton

**File:** `src/pubsubManager.ts`

The central class that manages all Pub/Sub state. It is implemented as a **Singleton** to ensure only one instance manages subscriptions and the Redis connection throughout the application's lifetime.

```
pubsubManager
├── instance: pubsubManager       (static, lazily created)
├── redisClient: RedisClientType  (single Redis connection)
└── subscribers: Map<topic, Set<subscriberId>>  (in-memory state)
```

#### Dual-layer state

Subscriber data is maintained in **two layers in parallel**:

1. **In-memory `Map<string, Set<string>>`** — provides fast, synchronous reads for the HTTP layer (no Redis round-trip needed to answer "who is subscribed to X?").
2. **Redis Sets** — persist subscription state beyond the process lifetime, so data survives restarts.

#### Key methods

| Method | Description |
|---|---|
| `getInstance()` | Returns the single shared instance (creates it on first call). |
| `subscribe(topic, subscriberId)` | Registers a subscriber for a topic in both the in-memory map and Redis (`SADD`). Creates the topic entry if it does not yet exist. |
| `unsubscribe(topic, subscriberId)` | Removes a subscriber from both stores (`SREM`). Automatically cleans up the topic entry from both the map and Redis (`DEL`) when the last subscriber leaves. |
| `getSubscribers(topic)` | Returns the in-memory `Set` of subscriber IDs for the given topic, or `undefined` if the topic doesn't exist. |
| `handleMessage(topic, message)` | Fans a message out to all registered subscribers for a topic, logging the delivery for each one. |
| `disconnect()` | Gracefully closes the Redis connection (`QUIT`). |

---

### REST API

**File:** `src/index.ts`

The Express server exposes three HTTP endpoints that delegate to `pubsubManager`:

#### `POST /subscribe`

Register a subscriber to a topic.

**Request body:**
```json
{
  "topic": "news",
  "subscriberId": "user-42"
}
```

**Response:**
```
Subscribed user-42 to topic news
```

---

#### `POST /unsubscribe`

Remove a subscriber from a topic.

**Request body:**
```json
{
  "topic": "news",
  "subscriberId": "user-42"
}
```

**Response:**
```
Unsubscribed user-42 from topic news
```

---

#### `GET /subscribers/:topic`

List all current subscribers for a topic.

**Example:** `GET /subscribers/news`

**Response (200):**
```json
["user-42", "user-99"]
```

**Response (404):** Returned when no subscribers are found for the topic.

---

### Redis Data Model

Each topic is stored in Redis as a **Set**, where the key is the topic name and the members are subscriber IDs.

| Operation | Redis Command | When |
|---|---|---|
| Add subscriber | `SADD <topic> <subscriberId>` | On `subscribe()` |
| Remove subscriber | `SREM <topic> <subscriberId>` | On `unsubscribe()` |
| Delete topic | `DEL <topic>` | When last subscriber leaves |

---

## Getting Started

### Prerequisites

- **Node.js** (v18+)
- **Redis** running locally on the default port (`6379`)

### Install dependencies

```bash
npm install
```

### Run the server

```bash
npm run dev
```

The server starts on **port 3000**.

### Example usage

```bash
# Subscribe two users to the "sports" topic
curl -X POST http://localhost:3000/subscribe \
  -H "Content-Type: application/json" \
  -d '{"topic": "sports", "subscriberId": "alice"}'

curl -X POST http://localhost:3000/subscribe \
  -H "Content-Type: application/json" \
  -d '{"topic": "sports", "subscriberId": "bob"}'

# List subscribers
curl http://localhost:3000/subscribers/sports
# ["alice", "bob"]

# Unsubscribe alice
curl -X POST http://localhost:3000/unsubscribe \
  -H "Content-Type: application/json" \
  -d '{"topic": "sports", "subscriberId": "alice"}'
```

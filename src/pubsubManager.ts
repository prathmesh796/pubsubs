import { createClient } from 'redis'
import type { RedisClientType } from 'redis'

export class pubsubManager {
    private static instance: pubsubManager;
    private redisClient: RedisClientType;
    private subscribers: Map<string, Set<string>>;


    static getInstance(): pubsubManager {
        if (!pubsubManager.instance) {
            pubsubManager.instance = new pubsubManager();
        }
        return pubsubManager.instance;
    }


    private constructor() {
        this.redisClient = createClient();
        this.redisClient.connect().catch(console.error);
        this.subscribers = new Map<string, Set<string>>();
    }

    public subscribe(topic: string, subscriberId: string): void {
        if (!this.subscribers.has(topic)) {
            this.subscribers.set(topic, new Set<string>());
            this.redisClient.SADD(topic, subscriberId).catch(console.error);
        }

        this.subscribers.get(topic)!.add(subscriberId);
        this.redisClient.SADD(topic, subscriberId).catch(console.error);
    }

    public unsubscribe(topic: string, subscriberId: string): void {
        if (this.subscribers.has(topic)) {
            this.subscribers.get(topic)!.delete(subscriberId);
            this.redisClient.SREM(topic, subscriberId).catch(console.error);

            if (this.subscribers.get(topic)!.size === 0) {
                this.subscribers.delete(topic);
                this.redisClient.DEL(topic).catch(console.error);
            }
        }
    }

    public getSubscribers(topic: string): Set<string> | undefined {
        return this.subscribers.get(topic);
    }

    public handleMessage(topic: string, message: string): void {
        const subscribers = this.subscribers.get(topic);
        if (subscribers) {
            subscribers.forEach(subscriberId => {
                console.log(`Message for subscriber ${subscriberId} on topic ${topic}: ${message}`);
            });
        }
    }

    public async disconnect(): Promise<void> {
        await this.redisClient.quit();
    }
}
import express from 'express';
import type { Request, Response } from 'express';
import { pubsubManager } from './pubsubManager.js';

const app = express();
const pubSub = pubsubManager.getInstance();

app.use(express.json());

app.post('/subscribe', (req: Request, res: Response) => {
    const { topic, subscriberId } = req.body;
    pubSub.subscribe(topic, subscriberId);
    res.send(`Subscribed ${subscriberId} to topic ${topic}`);
});

app.post('/unsubscribe', (req: Request, res: Response) => {
    const { topic, subscriberId } = req.body;
    pubSub.unsubscribe(topic, subscriberId);
    res.send(`Unsubscribed ${subscriberId} from topic ${topic}`);
});

app.get('/subscribers/:topic', (req: Request, res: Response) => {
    const topic = req.params.topic;

    if (!topic || Array.isArray(topic)) {
        res.status(400).send('Topic is required');
        return;
    }

    const subscribers = pubSub.getSubscribers(topic);
    if (subscribers) {
        res.send(Array.from(subscribers));
    } else {
        res.status(404).send(`No subscribers found for topic ${topic}`);
    }
});

app.listen(3000, () => {
    console.log('Pub/Sub server running on port 3000');
});
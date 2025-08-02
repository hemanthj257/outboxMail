import { WebSocketServer, WebSocket } from 'ws';

const clients = new Set<WebSocket>();

const wss = new WebSocketServer({ port : 8080 })

wss.on('connection', (ws) => {
    console.log('websocket client connected')
    clients.add(ws)

    ws.on('close', () => {
        console.log("websocket disconnected")
        clients.delete(ws)
    })

    ws.on('ping', () => ws.pong)
})

export const pushEmailToClients = (email : any) => {
    const data = JSON.stringify(email)
    for( const ws of clients){
        if(ws.readyState === ws.OPEN){
            ws.send(data);
        }
    }
}

console.log('websocket running at ws://localhost:8080')

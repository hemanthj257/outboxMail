import {Client} from 'es8'

export const es8Client = new Client({
    node : 'http://localhost:9200',
    auth : {
        apiKey : 'U3hTdmY1Z0I2R2pwMXFzalpmV1I6M0EzSnlOUXZBeGhuZzY4NVg0a0dUQQ=='
    }
})
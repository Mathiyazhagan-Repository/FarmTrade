import express from 'express'
import animalsroutes from './Routes/animalsRoutes.js'
import authRoutes from './Routes/authRoutes.js'
import cors from 'cors'
const app = express();

//
app.use(cors())

//Build-in Middleware
app.use(express.json());


app.use((req,res,next)=>{
    console.log('Middleware Executed');
    next();
})

app.get('/',(req,res)=>{
    res.send('welcom to FarmTrade API')
})
app.use('/animals', animalsroutes)
app.use('/api/auth', authRoutes)

export default app;
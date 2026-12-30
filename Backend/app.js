import express from 'express'
import animalsroutes from './Routes/animalsRoutes.js'
import authRoutes from './Routes/authRoutes.js'
import categoriesRoutes from './Routes/categoriesRoutes.js'
import sellersRoutes from './Routes/sellersRoutes.js'
import inquiriesRoutes from './Routes/inquiriesRoutes.js'
import testimonialsRoutes from './Routes/testimonialsRoutes.js'
import sellerAccountRoutes from './Routes/sellerAccountRoutes.js'
import userRoutes from './Routes/userRoutes.js'
import favoritesRoutes from './Routes/favoritesRoutes.js'
import enquiriesRoutes from './Routes/enquiriesRoutes.js'
import notificationsRoutes from './Routes/notificationsRoutes.js'
import purchaseRequestsRoutes from './Routes/purchaseRequestsRoutes.js'
import messagingRoutes from './Routes/messagingRoutes.js'
import reviewsRoutes from './Routes/reviewsRoutes.js'
import supportRoutes from './Routes/supportRoutes.js'
import cors from 'cors'
import path from 'path'
const app = express();

app.set('trust proxy', 1) // Production API traffic arrives through one trusted proxy.
app.use(cors())

app.use(express.json());

app.use((req,res,next)=>{
     next();
})

app.get('/',(req,res)=>{
    res.send('welcom to FarmTrade API')
})
app.use('/animals', animalsroutes)
app.use('/api/animals', animalsroutes)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/favorites', favoritesRoutes)
app.use('/api/enquiries', enquiriesRoutes)
app.use('/api/purchase-requests', purchaseRequestsRoutes)
app.use('/api/messages', messagingRoutes)
app.use('/api/notifications', notificationsRoutes)
app.use('/api/reviews', reviewsRoutes)
app.use('/api/support', supportRoutes)
app.use('/api/categories', categoriesRoutes)
app.use('/api/sellers', sellersRoutes)
app.use('/api/seller', sellerAccountRoutes)
app.use('/api/inquiries', inquiriesRoutes)
app.use('/api/testimonials', testimonialsRoutes)

app.use('/uploads', express.static(path.join(process.cwd(),'uploads')));

export default app;
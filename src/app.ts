import express, { Request, Response } from "express";
import initDB from "./config/db";
import { authRoutes } from "./modules/auth/auth.routes";
import { userRouter } from "./modules/user/user.routes";
import { vehicleRouter } from "./modules/vehicle/vehicle.routes";
import { bookingRouter } from "./modules/booking/booking.route";

const app = express();

//Parse
app.use(express.json());

//DATABASE
initDB();

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "This is root toute",
    author: "Niamul Islam Lipu",
  })
});

//Auth Route
app.use("/api/v1/auth", authRoutes);

//User Route
app.use("/api/v1/users", userRouter);

//Vehicle Route
app.use("/api/v1/vehicles", vehicleRouter);

//Booking Route
app.use("/api/v1/bookings", bookingRouter)

app.use((req:Request,res:Response)=>{
  res.status(404).json({
    success:false,
    message:`Route not found: ${req.method} ${req.originalUrl}`
  })
})

export default app;

import express, { Request, Response } from "express";
import initDB from "./config/db";
import { authRoutes } from "./modules/auth/auth.routes";
import { userRouter } from "./modules/user/user.routes";
import { vehicleRouter } from "./modules/vehicle/vehicle.routes";

const app = express();

//Parse
app.use(express.json());

//DATABASE
initDB();

app.get("/", (req: Request, res: Response) => {
  res.send("Hello World!");
});

//Auth Route
app.use("/api/v1/auth", authRoutes);

//User Route
app.use("/api/v1/users", userRouter);

//Vehicle Route
app.use("/api/v1/vehicles", vehicleRouter);

export default app;

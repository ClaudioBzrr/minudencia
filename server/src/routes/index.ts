import { Router } from "express";
import { authMiddleware } from "@/common/auth-middleware";
import publicRoutes from "./public-routes";
import productRoutes from "./product-routes";

export const routes = Router();

// Public: health, demo entry and demo profile list.
routes.use(publicRoutes);

// Everything below requires the demo session cookie.
routes.use(authMiddleware);
routes.use("/api", productRoutes);

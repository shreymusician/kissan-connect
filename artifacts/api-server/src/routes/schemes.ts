import { Router } from "express";
import schemes from "../data/schemes.json";

export const schemesRouter = Router().get("/schemes", (_req, res) => {
  res.json(schemes);
});

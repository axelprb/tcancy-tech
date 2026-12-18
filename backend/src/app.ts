import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { config } from "./config";
import { errorHandler, notFound } from "./middleware/error";
import { adminRouter } from "./routes/admin";
import { alumniRouter } from "./routes/alumni";
import { applicationsRouter } from "./routes/applications";
import { authRouter } from "./routes/auth";
import { dashboardRouter } from "./routes/dashboard";
import { documentsRouter } from "./routes/documents";
import { jobsRouter } from "./routes/jobs";
import { profileRouter } from "./routes/profile";
import { testimonialsRouter } from "./routes/testimonials";

export const app = express();
app.set("trust proxy", config.trustProxy);

app.use(helmet());
// Only our frontend may call the API from a browser; credentials lets the refresh cookie through.
app.use(cors({ origin: config.frontendOrigin, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use("/alumni", alumniRouter);
app.use("/admin", adminRouter);
app.use(jobsRouter);
app.use(applicationsRouter);
app.use(profileRouter);
app.use(dashboardRouter);
app.use(documentsRouter);
app.use(testimonialsRouter);

app.use(notFound);
app.use(errorHandler);

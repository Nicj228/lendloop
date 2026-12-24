import { httpRouter } from "convex/server";
import { overdueLoans, receipts, reminders, workflowErrors } from "./automation/http";

/** Endpoints for n8n only. Each one requires a valid HMAC signature. */
const http = httpRouter();

http.route({ path: "/n8n/overdue-loans", method: "GET", handler: overdueLoans });
http.route({ path: "/n8n/receipts", method: "POST", handler: receipts });
http.route({ path: "/n8n/reminders", method: "POST", handler: reminders });
http.route({ path: "/n8n/errors", method: "POST", handler: workflowErrors });

export default http;

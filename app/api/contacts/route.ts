import { creerHandlers } from "../../../services/contacts-http";
import { serviceContactsLocal } from "../../../services/contacts-server";

export async function GET() {
  return creerHandlers({
    ajouter: (...args) => serviceContactsLocal().ajouter(...args),
    lister: () => serviceContactsLocal().lister(),
  }).GET();
}
export async function POST(request: Request) { return creerHandlers(serviceContactsLocal()).POST(request); }

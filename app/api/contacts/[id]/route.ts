import { creerHandlersFiches } from "../../../../services/fiches-http";
import { serviceFichesLocal } from "../../../../services/fiches-server";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) { return creerHandlersFiches(serviceFichesLocal()).GET((await context.params).id); }
export async function DELETE(request: Request, context: Context) { return creerHandlersFiches(serviceFichesLocal()).DELETE((await context.params).id, request); }
export async function PUT(request: Request, context: Context) { return creerHandlersFiches(serviceFichesLocal()).PUT((await context.params).id, request); }

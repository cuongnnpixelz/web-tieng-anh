import { resultRoute } from "@/features/reading/http";

type Context = RouteContext<"/api/v1/results/[...segments]">;
async function dispatch(request: Request, context: Context) {
  return resultRoute(request, (await context.params).segments);
}

export {
  dispatch as GET,
  dispatch as POST,
  dispatch as PUT,
  dispatch as PATCH,
  dispatch as DELETE,
};

import { m } from "@paraglide/messages.js";
import { type Translate, useTranslate } from "@shared/language/use-translate";
import { assertNever } from "@shared/utils/assert-never";
import { useRouteError } from "react-router";
import { getRouteErrorCode, ROUTE_ERROR_CODES } from "./route-error";
import { RouteErrorPage } from "./route-error-page";

export function RouteErrorBoundary() {
  const t = useTranslate();
  const error = useRouteError();

  return <RouteErrorPage title={getErrorTitle(error, t)} />;
}

function getErrorTitle(error: unknown, t: Translate): string {
  const code = getRouteErrorCode(error);

  switch (code) {
    case ROUTE_ERROR_CODES.boardNotFound:
      return t(m.errorBoardNotFound);
    case ROUTE_ERROR_CODES.boardSetNotFound:
      return t(m.errorBoardSetNotFound);
    case ROUTE_ERROR_CODES.boardFileURLImportFailed:
      return t(m.errorBoardFileURLImportFailed);
    case undefined:
      return t(m.errorGenericTitle);
    default:
      return assertNever(code);
  }
}

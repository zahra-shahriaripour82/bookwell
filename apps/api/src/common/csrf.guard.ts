import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';

// methods that only read, so we never check them
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

// "http://localhost:3000/login" → "http://localhost:3000"
function originFromReferer(referer: string | undefined): string | undefined {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return undefined; // not a valid address
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();

    if (SAFE_METHODS.includes(req.method)) return true;

    // 415: only JSON (the header can be "application/json; charset=utf-8")
    const contentType = (req.headers['content-type'] ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    if (contentType !== 'application/json')
      throw new UnsupportedMediaTypeException('Only JSON is accepted');

    // 403: the request must come from one of our own websites (exact match)
    const allowed = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((o) => o.trim());
    const origin = req.headers.origin ?? originFromReferer(req.headers.referer);
    if (!allowed.includes(origin))
      throw new ForbiddenException('Request from an unknown website');
    return true;
  }
}

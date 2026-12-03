import { ArrowLeft, Compass, RotateCcw, TriangleExclamationPoint } from 'lucide-react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <span className="font-mono text-sm text-accent">404</span>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">This frame doesn’t exist.</h1>
      <p className="mt-3 max-w-md text-muted">The page you’re looking for was moved, renamed, or never shipped.</p>
      <div className="mt-8 flex gap-2">
        <Button asChild variant="primary">
          <Link to="/">
            <ArrowLeft className="size-4" /> Back home
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/playground">
            <Compass className="size-4" /> Open playground
          </Link>
        </Button>
      </div>
    </div>
  )
}

export function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : 'Unknown error'
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center text-fg">
      <span className="flex size-12 items-center justify-center rounded-2xl border border-danger/30 bg-danger/10 text-danger">
        <TriangleExclamationPoint className="size-5" />
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 max-w-md font-mono text-xs text-muted">{message}</p>
      <div className="mt-6 flex gap-2">
        <Button variant="primary" onClick={() => window.location.reload()}>
          <RotateCcw className="size-4" /> Reload
        </Button>
        <Button asChild variant="secondary">
          <a href="/">Go home</a>
        </Button>
      </div>
    </div>
  )
}

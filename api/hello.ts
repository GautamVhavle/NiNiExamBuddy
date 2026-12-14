export function GET() {
  return Response.json({
    message: 'Hello from Vercel Functions!',
    timestamp: new Date().toISOString(),
  })
}

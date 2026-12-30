// UTC timestamps are stored as Date.toISOString() in D1.
export default {
  async scheduled(event: ScheduledController, env: { DB: D1Database }) {
    const at = new Date(event.scheduledTime).toISOString();
    try {
      const [expired, stale] = await env.DB.batch([
        env.DB.prepare('DELETE FROM custom_inquiries WHERE expires_at <= ?').bind(at),
        env.DB.prepare('DELETE FROM submit_rate_limits WHERE window_date < ?').bind(at.slice(0, 10)),
      ]);
      console.log('Expired inquiries and rate windows removed', expired.meta.changes, stale.meta.changes);
    } catch {
      // Surface the failed invocation to Workers monitoring without leaking rows or SQL.
      throw new Error('D1 retention sweep failed');
    }
  },
} satisfies ExportedHandler<{ DB: D1Database }>;

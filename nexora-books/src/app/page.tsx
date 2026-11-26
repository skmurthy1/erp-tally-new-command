import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { clientFirms } from '@/db/schema';
import { getSession } from '@/lib/server/session';

export default async function Home() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role === 'ca_admin' || session.role === 'ca_staff') redirect('/ca');
  if (session.defaultClientFirmId) {
    const [firm] = await db
      .select({ code: clientFirms.code })
      .from(clientFirms)
      .where(eq(clientFirms.id, session.defaultClientFirmId));
    if (firm) redirect(`/firm/${firm.code}`);
  }
  redirect('/login');
}

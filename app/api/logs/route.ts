import { NextRequest, NextResponse } from 'next/server';
import { getLogs, addLog } from '@/lib/db';

export async function GET() {
  try {
    const logs = await getLogs();
    return NextResponse.json(logs);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { peptideId, note } = await req.json();
    const entry = await addLog(peptideId, note || '');
    return NextResponse.json(entry);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

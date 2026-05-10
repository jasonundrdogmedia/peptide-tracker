import { NextRequest, NextResponse } from 'next/server';
import { getConfigs, updateConfig } from '@/lib/db';

export async function GET() {
  try {
    const configs = await getConfigs();
    return NextResponse.json(configs);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { peptideId, field, value } = await req.json();
    await updateConfig(peptideId, field, value);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

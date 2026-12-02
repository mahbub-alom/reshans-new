import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import {
  extractAdminFromRequest,
  invalidateAllUserSessions,
  logSecurityEvent,
  getClientIp,
} from '@/lib/auth';

// GET: List customer accounts for Admin
export async function GET(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin access required' },
        { status: 403 }
      );
    }

    const users = await prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        authProvider: true,
        phone: true,
        city: true,
        createdAt: true,
        updatedAt: true,
        orders: {
          select: {
            id: true,
            total: true,
            orderStatus: true,
            paymentStatus: true,
            createdAt: true,
            trackingNumber: true,
            items: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        addresses: {
          select: {
            id: true,
            title: true,
            street: true,
            city: true,
            phone: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      authProvider: u.authProvider,
      phone: u.phone,
      city: u.city,
      ordersCount: u.orders.length,
      totalSpent: u.orders.reduce((acc, o) => acc + o.total, 0),
      createdAt: u.createdAt,
      orders: u.orders,
      addresses: u.addresses,
    }));

    return NextResponse.json({ success: true, users: formatted });
  } catch (error: any) {
    console.error('Admin users fetch error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

// PATCH: Update customer status (Block/Active) or issue password reset
export async function PATCH(request: Request) {
  const ip = getClientIp(request);

  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin access required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userId, action, status, temporaryPassword } = body;

    if (!userId || !action) {
      return NextResponse.json(
        { success: false, error: 'Target userId and action are required' },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: 'Target customer not found' },
        { status: 404 }
      );
    }

    // ACTION: CHANGE STATUS (Active / Blocked)
    if (action === 'CHANGE_STATUS') {
      if (status !== 'Active' && status !== 'Blocked') {
        return NextResponse.json(
          { success: false, error: 'Invalid status' },
          { status: 400 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: { status },
      });

      if (status === 'Blocked') {
        await invalidateAllUserSessions(userId);
      }

      return NextResponse.json({
        success: true,
        message: `Customer status changed to ${status}.`,
        user: { id: updated.id, status: updated.status },
      });
    }

    // ACTION: RESET_PASSWORD
    if (action === 'RESET_PASSWORD') {
      const newTempPassword = temporaryPassword || `Reshans@${Math.floor(100000 + Math.random() * 900000)}`;
      const hashedPassword = await bcrypt.hash(newTempPassword, 10);

      await prisma.user.update({
        where: { id: userId },
        data: {
          password: hashedPassword,
          passwordResetReq: true,
          authProvider: 'LOCAL',
        },
      });

      await invalidateAllUserSessions(userId);

      await logSecurityEvent({
        eventType: 'PASSWORD_RESET',
        userId: targetUser.id,
        email: targetUser.email,
        ipAddress: ip,
        details: `Password reset initiated by Admin ${admin.email}`,
      });

      return NextResponse.json({
        success: true,
        message: `Password reset successfully. A temporary password has been assigned.`,
        temporaryPassword: newTempPassword,
      });
    }

    return NextResponse.json(
      { success: false, error: 'Unknown action specified' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('Admin user update error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Operation failed' },
      { status: 500 }
    );
  }
}

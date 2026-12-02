import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import {
  ADMIN_SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  createAdminToken,
  extractAdminFromRequest,
  logSecurityEvent,
  getClientIp,
} from '@/lib/auth';

export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;

// GET: Fetch Admin's own profile from dedicated `admins` table
export async function GET(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin access required' },
        { status: 403 }
      );
    }

    const dbAdmin = await prisma.admin.findUnique({
      where: { id: admin.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        phone: true,
        city: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!dbAdmin) {
      return NextResponse.json(
        { success: false, error: 'Administrator not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      admin: dbAdmin,
    });
  } catch (error: any) {
    console.error('Error fetching admin profile:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT: Update Admin profile (Name, Avatar, Password, or invalidate all other tokens)
export async function PUT(request: Request) {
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
    const { action } = body;

    // ACTION 1: Update profile basic info (Name, Avatar)
    if (action === 'update_profile') {
      const { name, avatar } = body;
      const updateData: Record<string, any> = {};

      if (name && typeof name === 'string' && name.trim()) {
        updateData.name = name.trim();
      }

      if (avatar !== undefined) {
        updateData.avatar = avatar;
      }

      if (body.email && body.email !== admin.email) {
        return NextResponse.json(
          { success: false, error: 'Admin email cannot be modified.' },
          { status: 400 }
        );
      }

      const updatedAdmin = await prisma.admin.update({
        where: { id: admin.id },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatar: true,
          phone: true,
          city: true,
        },
      });

      await logSecurityEvent({
        eventType: 'ROLE_CHANGE',
        userId: admin.id,
        email: admin.email,
        ipAddress: ip,
        details: `Admin profile updated for ${admin.email}`,
      });

      return NextResponse.json({
        success: true,
        message: 'Admin profile updated successfully',
        admin: updatedAdmin,
      });
    }

    // ACTION 2: Change Password with strict Regex & Bcrypt Hash
    if (action === 'change_password') {
      const { currentPassword, newPassword, confirmPassword } = body;

      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          { success: false, error: 'Current password and new password are required' },
          { status: 400 }
        );
      }

      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { success: false, error: 'New password and confirm password do not match' },
          { status: 400 }
        );
      }

      if (!PASSWORD_REGEX.test(newPassword)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 special character.',
          },
          { status: 400 }
        );
      }

      const dbAdmin = await prisma.admin.findUnique({
        where: { id: admin.id },
      });

      if (!dbAdmin) {
        return NextResponse.json(
          { success: false, error: 'Administrator account not found' },
          { status: 404 }
        );
      }

      const isMatch = await bcrypt.compare(currentPassword, dbAdmin.password);
      if (!isMatch) {
        return NextResponse.json(
          { success: false, error: 'Incorrect current password' },
          { status: 400 }
        );
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);

      const updatedAdmin = await prisma.admin.update({
        where: { id: admin.id },
        data: {
          password: hashedPassword,
          tokenVersion: { increment: 1 },
        },
      });

      const refreshedToken = await createAdminToken(updatedAdmin);

      await logSecurityEvent({
        eventType: 'PASSWORD_RESET',
        userId: admin.id,
        email: admin.email,
        ipAddress: ip,
        details: `Admin ${admin.email} changed their password securely`,
      });

      const response = NextResponse.json({
        success: true,
        token: refreshedToken,
        message: 'Password changed successfully',
      });

      response.cookies.set({
        name: ADMIN_SESSION_COOKIE_NAME,
        value: refreshedToken,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_TTL_SECONDS,
      });

      return response;
    }

    // ACTION 3: Stateless token rotation (Log out all other devices by bumping tokenVersion)
    if (action === 'revoke_other_sessions') {
      const updatedAdmin = await prisma.admin.update({
        where: { id: admin.id },
        data: { tokenVersion: { increment: 1 } },
      });

      const refreshedToken = await createAdminToken(updatedAdmin);

      await logSecurityEvent({
        eventType: 'LOGOUT',
        userId: admin.id,
        email: admin.email,
        ipAddress: ip,
        details: `Rotated stateless token version for ${admin.email}`,
      });

      const response = NextResponse.json({
        success: true,
        token: refreshedToken,
        message: 'All other active sessions have been signed out.',
      });

      response.cookies.set({
        name: ADMIN_SESSION_COOKIE_NAME,
        value: refreshedToken,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_TTL_SECONDS,
      });

      return response;
    }

    return NextResponse.json(
      { success: false, error: 'Invalid action provided' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('Error in admin profile update:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

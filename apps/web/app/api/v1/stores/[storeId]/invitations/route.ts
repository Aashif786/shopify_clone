import { StoreService } from "@calcart/stores";
import { getEmailService } from "@calcart/email";
import {
  apiSuccess,
  createStoreInvitationValidator,
  handleApiError,
  requireAuth,
  requireStoreOrNotFound,
  resolveRequestContext,
  validateBody,
  validateUuid,
} from "@/lib/api";

const storeService = new StoreService();

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

export async function GET(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    requireAuth(ctx);
    const { storeId } = await Promise.resolve(context.params);
    validateUuid(storeId, "storeId");

    await requireStoreOrNotFound(ctx, storeId, "admin");

    const invitations = await storeService.listStoreInvitations(
      ctx.db,
      storeId,
      ctx.auth!.user.id
    );

    return apiSuccess({ items: invitations }, { status: 200, requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    requireAuth(ctx);
    const { storeId } = await Promise.resolve(context.params);
    validateUuid(storeId, "storeId");

    await requireStoreOrNotFound(ctx, storeId, "admin");

    const body = await validateBody(req, createStoreInvitationValidator);

    const result = await storeService.createStoreInvitation(
      ctx.db,
      storeId,
      ctx.auth!.user.id,
      body
    );

    const store = await storeService.getStoreById(
      ctx.db,
      storeId,
      ctx.auth!.user.id
    );

    let emailSent = false;
    let emailError: string | undefined;

    try {
      const supportEmail =
        store.settings?.supportEmail?.trim() ||
        store.settings?.contactEmail?.trim() ||
        null;
      const senderReplyTo = supportEmail ?? undefined;

      // Platform-branded merchant portal invitations use the verified platform sender
      // (matching forgot-password, invitation accepted, and invitation revoked flows),
      // while routing replies to the store's support/contact address.
      const emailService = getEmailService();
      const sendResult = await emailService.sendStaffInvitation({
        to: result.email,
        token: result.rawToken,
        storeName: store.name,
        inviterName: ctx.auth!.user.name || ctx.auth!.user.email,
        role: result.role,
        expiresAt: result.expiresAt,
        replyTo: senderReplyTo,
      });
      emailSent = sendResult.success;
      if (!sendResult.success) {
        emailError = sendResult.error || "Failed to send invitation email";
        console.error(
          `[Stores:InviteStaff] Invitation delivery failed: ${sendResult.error} (category: ${sendResult.errorCategory})`
        );
      }
    } catch (emailErr) {
      emailSent = false;
      emailError =
        emailErr instanceof Error ? emailErr.message : "Failed to send invitation email";
      console.error("[Stores:InviteStaff] Invitation email delivery failed:", emailErr);
    }

    const isProd =
      process.env.APP_ENV === "production" ||
      process.env.APP_ENV === "staging" ||
      (process.env.NODE_ENV === "production" &&
        process.env.APP_ENV !== "demo" &&
        process.env.APP_ENV !== "development");
    return apiSuccess(
      {
        invitation: {
          id: result.id,
          storeId: result.storeId,
          email: result.email,
          role: result.role,
          status: result.status,
          expiresAt: result.expiresAt,
          createdAt: result.createdAt,
        },
        emailSent,
        ...(emailError ? { emailError } : {}),
        invitationToken: isProd ? undefined : result.rawToken,
        invitationUrl: isProd ? undefined : `/merchant/invitations/accept?token=${result.rawToken}`,
      },
      { status: 201, requestId }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

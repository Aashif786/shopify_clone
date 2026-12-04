import { StoreService } from "@calcart/stores";
import { getEmailService } from "@calcart/email";
import {
  apiSuccess,
  handleApiError,
  requireAuth,
  requireStoreOrNotFound,
  resolveRequestContext,
  validateUuid,
} from "@/lib/api";

const storeService = new StoreService();

interface RouteContext {
  params: Promise<{ storeId: string; invitationId: string }>;
}

export async function DELETE(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    requireAuth(ctx);
    const { storeId, invitationId } = await Promise.resolve(context.params);
    validateUuid(storeId, "storeId");
    validateUuid(invitationId, "invitationId");

    await requireStoreOrNotFound(ctx, storeId, "admin");

    const revoked = await storeService.revokeStoreInvitation(
      ctx.db,
      storeId,
      ctx.auth!.user.id,
      invitationId
    );

    try {
      const store = await storeService.getStoreById(
        ctx.db,
        storeId,
        ctx.auth!.user.id
      );
      const supportEmail =
        store.settings?.supportEmail?.trim() ||
        store.settings?.contactEmail?.trim() ||
        null;
      const emailService = getEmailService();
      const sendResult = await emailService.sendStaffInvitationRevoked({
        to: revoked.email,
        storeName: store.name,
        replyTo: supportEmail ?? undefined,
      });
      if (!sendResult.success) {
        console.error(
          `[Stores:RevokeInvitation] Notification delivery failed: ${sendResult.error} (category: ${sendResult.errorCategory})`
        );
      }
    } catch (emailErr) {
      console.error("[Stores:RevokeInvitation] Notification delivery failed:", emailErr);
    }

    return apiSuccess({ invitation: revoked }, { status: 200, requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

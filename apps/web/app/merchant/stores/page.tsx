"use client";

import React, { Suspense } from "react";
import { Spinner } from "@calcart/ui";
import { MerchantShell } from "../../../src/components/merchant/MerchantShell";
import { StoreManagerWorkspace } from "../../../src/components/merchant/stores/store-manager-workspace";
import { useAuth } from "../../../src/context/auth-context";

export default function MerchantStoresPage() {
  const { user, logout } = useAuth();

  return (
    <MerchantShell
      activePath="/merchant/stores"
      userName={user?.name}
      onLogout={logout}
    >
      <Suspense
        fallback={
          <div className="p-10 flex items-center justify-center min-h-[320px]">
            <Spinner />
          </div>
        }
      >
        <StoreManagerWorkspace />
      </Suspense>
    </MerchantShell>
  );
}

"use client";

import React from "react";
import type {
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  OrderStatus,
  ShipmentStatus,
} from "@calcart/orders";
import type { ReturnRequestStatus } from "@calcart/returns";
import { Badge } from "@calcart/ui";
import {
  getOrderFulfillmentBadgeConfig,
  getOrderPaymentBadgeConfig,
  getOrderStatusBadgeConfig,
  getReturnStatusBadgeConfig,
  getShipmentStatusBadgeConfig,
} from "../../../lib/merchant-order-helpers";

export interface OrderStatusBadgeProps {
  status: OrderStatus;
  size?: "sm" | "md";
}

export function OrderStatusBadge({ status, size = "sm" }: OrderStatusBadgeProps) {
  const { variant, label } = getOrderStatusBadgeConfig(status);
  return (
    <Badge variant={variant} size={size}>
      {label}
    </Badge>
  );
}

export interface OrderPaymentBadgeProps {
  status: OrderPaymentStatus;
  size?: "sm" | "md";
}

export function OrderPaymentBadge({ status, size = "sm" }: OrderPaymentBadgeProps) {
  const { variant, label } = getOrderPaymentBadgeConfig(status);
  return (
    <Badge variant={variant} size={size}>
      {label}
    </Badge>
  );
}

export interface OrderFulfillmentBadgeProps {
  status: OrderFulfillmentStatus;
  size?: "sm" | "md";
}

export function OrderFulfillmentBadge({
  status,
  size = "sm",
}: OrderFulfillmentBadgeProps) {
  const { variant, label } = getOrderFulfillmentBadgeConfig(status);
  return (
    <Badge variant={variant} size={size}>
      {label}
    </Badge>
  );
}

export interface ShipmentStatusBadgeProps {
  status: ShipmentStatus;
  size?: "sm" | "md";
}

export function ShipmentStatusBadge({
  status,
  size = "sm",
}: ShipmentStatusBadgeProps) {
  const { variant, label } = getShipmentStatusBadgeConfig(status);
  return (
    <Badge variant={variant} size={size}>
      {label}
    </Badge>
  );
}

export interface ReturnStatusBadgeProps {
  status: ReturnRequestStatus;
  size?: "sm" | "md";
}

export function ReturnStatusBadge({
  status,
  size = "sm",
}: ReturnStatusBadgeProps) {
  const { variant, label } = getReturnStatusBadgeConfig(status);
  return (
    <Badge variant={variant} size={size}>
      {label}
    </Badge>
  );
}

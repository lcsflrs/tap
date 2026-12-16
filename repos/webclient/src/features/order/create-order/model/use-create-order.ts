import { useMutation } from "@apollo/client/react";
import type { CreateOrderInput, CreatedOrderDto } from "@/entities/order/model/types";
import { CREATE_ORDER } from "../api/create-order.graphql";

export type CreateOrderMutationData = {
  createOrder: CreatedOrderDto;
};

export type CreateOrderMutationVars = {
  input: CreateOrderInput;
};

export function useCreateOrder() {
  const [mutate, mutationResult] = useMutation<
    CreateOrderMutationData,
    CreateOrderMutationVars
  >(CREATE_ORDER);

  return {
    createOrder: mutate,
    ...mutationResult,
  };
}

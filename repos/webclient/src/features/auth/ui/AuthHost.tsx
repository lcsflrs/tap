import { useEffect } from "react";
import { useAuthStore } from "../model/auth.store";
import {
  EmailRequestModal,
  EmailVerifyModal,
  RegisterModal,
} from "./RegisterModal";
import { PendentDataModal } from "./PendentDataModal";

export function AuthHost() {
  const open = useAuthStore((s) => s.open);
  const modalContent = useAuthStore((s) => s.modalContent);
  const closeModal = useAuthStore((s) => s.closeModal);
  const session = useAuthStore((s) => s.session);
  const openPendentData = useAuthStore((s) => s.openPendentData);

  useEffect(() => {
    if (session?.status === "pendent" && modalContent !== "pendent-data") {
      openPendentData();
    }
  }, [session?.status, modalContent, openPendentData]);

  return (
    <>
      <RegisterModal
        open={open && modalContent === "signin"}
        onClose={closeModal}
      />
      <EmailRequestModal
        open={open && modalContent === "email-request"}
        onClose={closeModal}
      />
      <EmailVerifyModal
        open={open && modalContent === "email-verify"}
        onClose={closeModal}
      />
      <PendentDataModal
        open={open && modalContent === "pendent-data"}
        onClose={closeModal}
      />
    </>
  );
}

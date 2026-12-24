import type { ReactNode } from "react";

export interface AuthViewProps {
  title: ReactNode;
  description: ReactNode;
  usernameLabel: ReactNode;
  passwordLabel: ReactNode;
  errorMessage: ReactNode | null;
  formAction: (formData: FormData) => void | Promise<void>;
  hiddenFieldsSlot: ReactNode;
  submitButtonSlot: ReactNode;
}

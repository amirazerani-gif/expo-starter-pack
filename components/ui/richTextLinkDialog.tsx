/**
 * components/ui/richTextLinkDialog.tsx
 * ─────────────────────────────────────────────────────────────
 * The "insert link" dialog of RichTextEditor: a link text and a web address,
 * validated with react-hook-form and zod. It can be used on its own.
 *
 *   <RichTextLinkDialog
 *     visible={open}
 *     onClose={() => setOpen(false)}
 *     onInsert={(title, url) => editor.insertLink(title, url)}
 *   />
 *
 * Props   visible, onClose, onInsert(title, url)
 * Rules   the text is required and the address must start with http:// or
 *         https://. Both are trimmed. The form clears when the dialog closes.
 * ─────────────────────────────────────────────────────────────
 */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useTheme } from "@/theme";
import { zodResolver } from "@hookform/resolvers/zod";
import React, { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { z } from "zod";

export interface RichTextLinkDialogProps {
  visible: boolean;
  onClose: () => void;
  onInsert: (title: string, url: string) => void;
}

export function RichTextLinkDialog({
  visible,
  onClose,
  onInsert,
}: RichTextLinkDialogProps) {
  const { spacing } = useTheme();
  const { t } = useTranslation();

  const schema = useMemo(
    () =>
      z.object({
        title: z.string().trim().min(1, t("richText.linkTextRequired")),
        url: z
          .string()
          .trim()
          .pipe(
            z.url({ protocol: /^https?$/, error: t("richText.urlInvalid") }),
          ),
      }),
    [t],
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: "", url: "" },
  });

  const close = () => {
    reset();
    onClose();
  };

  const submit = handleSubmit(({ title, url }) => {
    onInsert(title, url);
    close();
  });

  return (
    <Modal visible={visible} onClose={close} title={t("richText.insertLink")}>
      <View style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="title"
          render={({ field }) => (
            <Input
              label={t("richText.linkText")}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              placeholder={t("richText.linkTextPlaceholder")}
              error={errors.title?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="url"
          render={({ field }) => (
            <Input
              label={t("richText.url")}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              placeholder="https://..."
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              error={errors.url?.message}
            />
          )}
        />

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Button
            title={t("common.cancel")}
            variant="outline"
            onPress={close}
            style={{ flex: 1 }}
          />
          <Button
            title={t("richText.insert")}
            onPress={submit}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Modal>
  );
}

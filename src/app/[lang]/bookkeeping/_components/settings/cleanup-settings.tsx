import {
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTitle,
  CollapsibleTrigger,
  DsIcon,
} from "@landing-page/design-system";
import { Trans, useLingui } from "@lingui/react/macro";
import { isValidCleanupRange } from "@/lib/bbq/cleanup";
import type { SettingsData } from "../../_hooks/use-settings-data";
import {
  SettingsAction,
  SettingsInput,
  SettingsRadioInput,
  SettingsRadioOption,
} from "./settings-ui";

export function CleanupSettings({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: Pick<
    SettingsData,
    | "task"
    | "startDate"
    | "setStartDate"
    | "endDate"
    | "setEndDate"
    | "photosOnly"
    | "setPhotosOnly"
    | "cleanup"
  >;
}) {
  const { t } = useLingui();
  const {
    task,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    photosOnly,
    setPhotosOnly,
    cleanup,
  } = data;
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} variant="card">
      <CollapsibleTrigger variant="flush">
        <DsIcon name="trash-2" data-icon="inline-start" aria-hidden="true" />
        <CollapsibleTitle>
          <Trans>清理瘦身</Trans>
        </CollapsibleTitle>
        <CollapsibleChevron />
      </CollapsibleTrigger>
      <CollapsibleContent variant="collapse">
        <fieldset
          disabled={task !== null}
          aria-busy={task === "cleanup"}
          className="flex min-w-0 flex-col gap-4 p-3 border-t border-border/60"
        >
          <legend className="sr-only">
            <Trans>清理瘦身</Trans>
          </legend>
          <p className="text-xs text-muted-foreground">
            <Trans>
              按记账日期筛选，包含起止日期。仅清理记录或记录中的图片，不会删除常用项目及标签数据。
            </Trans>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex min-w-0 flex-col gap-1 text-xs">
              <Trans>开始日期</Trans>
              <SettingsInput
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </label>
            <label className="flex min-w-0 flex-col gap-1 text-xs">
              <Trans>结束日期</Trans>
              <SettingsInput
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </label>
          </div>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-xs font-medium">
              <Trans>清理内容</Trans>
            </legend>
            <div className="flex flex-col gap-2">
              <SettingsRadioOption>
                <SettingsRadioInput
                  type="radio"
                  name="cleanup-mode"
                  value="photos"
                  checked={photosOnly}
                  onChange={() => setPhotosOnly(true)}
                />
                <Trans>仅移除图片，保留账目</Trans>
              </SettingsRadioOption>
              <SettingsRadioOption>
                <SettingsRadioInput
                  type="radio"
                  name="cleanup-mode"
                  value="records"
                  checked={!photosOnly}
                  onChange={() => setPhotosOnly(false)}
                />
                <Trans>移除记录及图片</Trans>
              </SettingsRadioOption>
            </div>
          </fieldset>
          <p className="text-xs text-muted-foreground">
            <Trans>清理后无法撤销，建议先导出包含图片的备份。</Trans>
          </p>
          <SettingsAction
            tone="danger"
            type="button"
            variant="ghost"
            disabled={!isValidCleanupRange(startDate, endDate)}
            onClick={() => void cleanup()}
          >
            {task === "cleanup" ? (
              <DsIcon
                name="loader-circle"
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <DsIcon name="trash-2" className="size-4" aria-hidden="true" />
            )}
            {task === "cleanup" ? t`清理中…` : t`清理所选范围`}
          </SettingsAction>
        </fieldset>
      </CollapsibleContent>
    </Collapsible>
  );
}

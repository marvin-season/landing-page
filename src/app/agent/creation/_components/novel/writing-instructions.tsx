import { Button, DsIcon, Textarea } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import {
  type ComponentProps,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { CustomSkillsDialog } from "./custom-skills-dialog";
import { useCustomWritingSkills } from "./custom-writing-skills";
import {
  applyWritingSkillSlash,
  filterWritingSkills,
  readSlashSkillQuery,
  selectedWritingSkills,
} from "./writing-skill-slash";
import { selectedWritingSkillIds } from "./writing-skills";

export function WritingInstructions({
  label,
  plain,
  className,
  skills,
  onSkillsChange,
  onSubmitShortcut,
  value,
  onChange,
  onKeyDown,
  disabled,
  ref,
  ...props
}: Omit<
  ComponentProps<"textarea">,
  "className" | "rows" | "maxLength" | "name" | "value" | "onChange"
> & {
  label: string;
  plain?: boolean;
  className?: string;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  skills?: string[];
  onSkillsChange?: (skills: string[]) => void;
  onSubmitShortcut?: () => void;
  ref?: Ref<HTMLTextAreaElement | null>;
}) {
  const listId = useId();
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const pickerButtonRef = useRef<HTMLButtonElement | null>(null);
  const [menuIndex, setMenuIndex] = useState(0);
  const [slash, setSlash] = useState<{ start: number; query: string } | null>(
    null,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  // 订阅自定义技法变化以实时刷新面板。
  useCustomWritingSkills();
  const skillPicker = Boolean(onSkillsChange);
  const menuOpen = Boolean(slash) || pickerOpen;
  const selected = selectedWritingSkills(skills);
  const filtered = menuOpen ? filterWritingSkills(slash?.query ?? "") : [];
  const activeSkill =
    filtered.length > 0
      ? filtered[Math.min(menuIndex, filtered.length - 1)]
      : null;

  function assignRef(node: HTMLTextAreaElement | null) {
    localRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }

  function syncSlash(nextValue: string, cursor: number) {
    if (!skillPicker || disabled) {
      setSlash(null);
      return;
    }
    const next = readSlashSkillQuery(nextValue, cursor);
    if (next) setPickerOpen(false);
    setSlash((current) => {
      if (
        (!current && !next) ||
        (current &&
          next &&
          current.start === next.start &&
          current.query === next.query)
      )
        return current;
      setMenuIndex(0);
      return next;
    });
  }

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (localRef.current?.contains(target)) return;
      if (pickerButtonRef.current?.contains(target)) return;
      const menu = document.getElementById(listId);
      if (menu?.contains(target)) return;
      setSlash(null);
      setPickerOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [listId, menuOpen]);

  function chooseSkill(skillId: string) {
    if (!onSkillsChange) return;
    if (slash) {
      // 用菜单打开时记下的 /query 范围删除，避免点选时 textarea 失焦导致光标错位、斜杠残留。
      const next = applyWritingSkillSlash(value, skillId, skills, slash);
      onChange({ target: { value: next.value } });
      onSkillsChange(next.skills);
      setSlash(null);
      requestAnimationFrame(() => {
        const input = localRef.current;
        if (!input) return;
        input.focus();
        input.setSelectionRange(next.cursor, next.cursor);
      });
      return;
    }
    const current = selectedWritingSkillIds(skills);
    const nextSkills = current.includes(skillId)
      ? current.filter((id) => id !== skillId)
      : [...current, skillId];
    onSkillsChange(nextSkills);
  }

  function removeSkill(skillId: string) {
    onSkillsChange?.(
      selectedWritingSkillIds(skills).filter((id) => id !== skillId),
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (menuOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSlash(null);
        setPickerOpen(false);
        return;
      }
      if (filtered.length) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setMenuIndex((index) => (index + 1) % filtered.length);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setMenuIndex(
            (index) => (index - 1 + filtered.length) % filtered.length,
          );
          return;
        }
        if (
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
          chooseSkill(filtered[Math.min(menuIndex, filtered.length - 1)].id);
          return;
        }
      }
    }
    if (
      onSubmitShortcut &&
      (event.metaKey || event.ctrlKey) &&
      event.key === "Enter" &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      onSubmitShortcut();
      return;
    }
    onKeyDown?.(event);
  }

  return (
    <div className="relative flex flex-col gap-2">
      {skillPicker ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {selected.map((skill) => (
            <span
              key={skill.id}
              title={skill.description}
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-(--board-ink)/20 bg-(--board-selected) py-0.5 pr-0.5 pl-2 text-xs font-medium text-(--board-ink)"
            >
              <skill.icon className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{skill.name}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-4.5 shrink-0 rounded-sm text-(--board-ink)/75 hover:bg-(--board-ink)/15 hover:text-(--board-ink)"
                disabled={disabled}
                aria-label={`移除技法 ${skill.name}`}
                onClick={() => removeSkill(skill.id)}
              >
                <DsIcon name="x" className="size-3" aria-hidden />
              </Button>
            </span>
          ))}
          <Button
            ref={pickerButtonRef}
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            aria-expanded={pickerOpen}
            aria-controls={menuOpen ? listId : undefined}
            className="h-6 gap-1 rounded-md border border-dashed border-border px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              setSlash(null);
              setMenuIndex(0);
              setPickerOpen((open) => !open);
            }}
          >
            <DsIcon name="plus" className="size-3" aria-hidden />
            技法
          </Button>
        </div>
      ) : null}
      <label className="block">
        <span className="sr-only">{label}</span>
        <Textarea
          {...props}
          ref={assignRef}
          value={value}
          disabled={disabled}
          variant={plain ? "plain" : undefined}
          name="requirements"
          rows={2}
          maxLength={4000}
          aria-controls={menuOpen ? listId : undefined}
          aria-expanded={menuOpen ? true : undefined}
          aria-autocomplete={skillPicker ? "list" : undefined}
          className={cn("resize-none px-2.5 leading-5", className)}
          onChange={(event) => {
            const next = event.target.value;
            onChange(event);
            syncSlash(next, event.target.selectionStart ?? next.length);
          }}
          onClick={(event) => {
            props.onClick?.(event);
            syncSlash(
              event.currentTarget.value,
              event.currentTarget.selectionStart,
            );
          }}
          onSelect={(event) => {
            props.onSelect?.(event);
            syncSlash(
              event.currentTarget.value,
              event.currentTarget.selectionStart,
            );
          }}
          onKeyUp={(event) => {
            props.onKeyUp?.(event);
            syncSlash(
              event.currentTarget.value,
              event.currentTarget.selectionStart,
            );
          }}
          onKeyDown={handleKeyDown}
        />
      </label>
      {menuOpen ? (
        <div
          id={listId}
          role="listbox"
          className="absolute inset-x-0 bottom-full z-30 mb-1.5 flex max-w-md flex-col gap-1.5 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-md"
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,6.25rem),1fr))] gap-1">
            {filtered.length ? (
              filtered.map((skill, index) => {
                const active =
                  index === Math.min(menuIndex, filtered.length - 1);
                const already = selected.some((item) => item.id === skill.id);
                return (
                  <Button
                    key={skill.id}
                    type="button"
                    size="sm"
                    variant="ghost"
                    role="option"
                    aria-selected={active}
                    className={cn(
                      "w-full min-w-0 justify-start gap-1.5 rounded-md border px-2 text-left",
                      already
                        ? "border-(--board-ink)/40 bg-(--board-selected)/45"
                        : "border-border/60",
                      active
                        ? "bg-(--board-selected) text-(--board-ink) hover:bg-(--board-selected) hover:text-(--board-ink)"
                        : "hover:bg-(--board-hover)",
                    )}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setMenuIndex(index)}
                    onClick={() => chooseSkill(skill.id)}
                  >
                    <skill.icon className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{skill.name}</span>
                  </Button>
                );
              })
            ) : (
              <p className="col-span-full px-2 py-1.5 text-xs text-muted-foreground">
                没有匹配的写作技法
              </p>
            )}
          </div>
          {activeSkill ? (
            <p className="border-t border-border/60 px-1 pt-1.5 text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">
                {activeSkill.name}：
              </span>
              {activeSkill.description}
            </p>
          ) : null}
          <div className="flex items-center justify-end border-t border-border/60 pt-1">
            <Button
              type="button"
              size="sm"
              variant="text"
              className="h-6 px-1 text-xs text-muted-foreground hover:text-foreground"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setSlash(null);
                setPickerOpen(false);
                setManageOpen(true);
              }}
            >
              管理自定义技法…
            </Button>
          </div>
        </div>
      ) : null}
      {skillPicker ? (
        <CustomSkillsDialog
          open={manageOpen}
          onOpenChange={setManageOpen}
          onSkillDeleted={removeSkill}
        />
      ) : null}
    </div>
  );
}

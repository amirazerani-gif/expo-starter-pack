/**
 * components/dev/componentDemos.tsx
 * The live examples shown under each UI kit entry on the Home screen, keyed
 * by the `id` of the entry in lib/constants/dev/componentDocs.ts. Each demo
 * shows every variant and state of its component.
 * Example-only: safe to delete with the rest of components/dev.
 */
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CameraModal, type CameraMode } from "@/components/ui/cameraModal";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { Dropdown, DropdownItem } from "@/components/ui/dropdown";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { MapDisplay } from "@/components/ui/mapDisplay";
import {
  MapPickerModal,
  type PickedLocation,
} from "@/components/ui/mapPickerModal";
import { List } from "@/components/ui/list";
import { RefreshScrollView } from "@/components/ui/refreshScrollView";
import { Modal, type ModalProps } from "@/components/ui/modal";
import { OtpInput } from "@/components/ui/otpInput";
import { RadioGroup } from "@/components/ui/radioGroup";
import { ScannerModal, type ScanResult } from "@/components/ui/scannerModal";
import { RichText } from "@/components/ui/richText";
import { RichTextEditor } from "@/components/ui/richTextEditor";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { TextArea } from "@/components/ui/textArea";
import { toast } from "@/components/ui/toast";
import { pickMedia } from "@/lib/media/pickMedia";
import type { MediaAsset } from "@/lib/media/types";
import { palette, useTheme } from "@/theme";
import React, { useRef, useState } from "react";
import { Image, ScrollView, View } from "react-native";

// ─── Layout helpers ─────────────────────────────────────────────
function Stack({ children }: { children: React.ReactNode }) {
  const { spacing } = useTheme();
  return <View style={{ gap: spacing.sm }}>{children}</View>;
}

function Row({ children }: { children: React.ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      {children}
    </View>
  );
}

function Caption({ children }: { children: string }) {
  return (
    <Text size="xs" dim>
      {children}
    </Text>
  );
}

// ─── Foundations ────────────────────────────────────────────────
const SWATCHES = [
  "primary",
  "secondary",
  "success",
  "warning",
  "error",
  "info",
  "background",
  "surface",
  "border",
  "textPrimary",
  "textSecondary",
] as const;

function ThemeDemo() {
  const { theme, radius, spacing } = useTheme();
  return (
    <Stack>
      <Caption>Colors</Caption>
      <Row>
        {SWATCHES.map((key) => (
          <View key={key} style={{ width: "30%", gap: 2 }}>
            <View
              style={{
                height: 28,
                borderRadius: radius.sm,
                backgroundColor: theme[key],
                borderWidth: 1,
                borderColor: theme.border,
              }}
            />
            <Text size="xs" dim numberOfLines={1}>
              {key}
            </Text>
          </View>
        ))}
      </Row>
      <Caption>Radius</Caption>
      <Row>
        {Object.entries(radius).map(([name, value]) => (
          <View key={name} style={{ alignItems: "center", gap: 2 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: value,
                borderWidth: 1,
                borderColor: theme.primary,
                backgroundColor: theme.backgroundSecondary,
              }}
            />
            <Text size="xs" dim>
              {name}
            </Text>
          </View>
        ))}
      </Row>
      <Caption>Spacing</Caption>
      <View style={{ gap: 4 }}>
        {Object.entries(spacing).map(([name, value]) => (
          <View
            key={name}
            style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <View
              style={{
                width: value,
                height: 8,
                borderRadius: 2,
                backgroundColor: theme.primary,
              }}
            />
            <Text size="xs" dim>
              {name} {value}
            </Text>
          </View>
        ))}
      </View>
    </Stack>
  );
}

function TextDemo() {
  const { theme, radius, spacing } = useTheme();
  return (
    <Stack>
      <Caption>Sizes</Caption>
      <Text size="xxl">xxl Heading</Text>
      <Text size="xl">xl Title</Text>
      <Text size="lg">lg Subtitle</Text>
      <Text size="md">md Body (default)</Text>
      <Text size="sm">sm Small</Text>
      <Text size="xs">xs Caption</Text>
      <Caption>Weights</Caption>
      <Text weight="regular">Regular</Text>
      <Text medium>Medium</Text>
      <Text semibold>Semibold</Text>
      <Text bold>Bold</Text>
      <Caption>Colors</Caption>
      <Text>Primary text</Text>
      <Text dim>Dim text</Text>
      <Text
        inverse
        style={{
          alignSelf: "flex-start",
          backgroundColor: theme.primary,
          color: palette.white,
          borderRadius: radius.sm,
          paddingHorizontal: spacing.sm,
          paddingVertical: 2,
        }}
      >
        Inverse on primary
      </Text>
    </Stack>
  );
}

function SizesDemo() {
  return (
    <Stack>
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size}>
          <Button
            title={size}
            size={size}
            style={{ flex: 1 }}
            onPress={() => {}}
          />
          <Input
            size={size}
            placeholder={`${size} input`}
            containerStyle={{ flex: 2 }}
          />
        </Row>
      ))}
    </Stack>
  );
}

// ─── Controls ───────────────────────────────────────────────────
function ButtonDemo() {
  const [loading, setLoading] = useState(false);
  return (
    <Stack>
      <Caption>Variants</Caption>
      <Button title="Solid" onPress={() => {}} />
      <Button title="Outline" variant="outline" onPress={() => {}} />
      <Button title="Ghost" variant="ghost" onPress={() => {}} />
      <Button title="Gradient" variant="gradient" onPress={() => {}} />
      <Caption>Sizes</Caption>
      <Button title="Large" size="lg" onPress={() => {}} />
      <Button title="Medium" size="md" onPress={() => {}} />
      <Button title="Small" size="sm" onPress={() => {}} />
      <Caption>Icons</Caption>
      <Button title="Send email" leftIcon="mail-outline" onPress={() => {}} />
      <Button
        title="Continue"
        variant="outline"
        rightIcon="arrow-forward"
        onPress={() => {}}
      />
      <Caption>States</Caption>
      <Button
        title="Tap to load"
        loading={loading}
        loadingTitle="Please wait…"
        onPress={() => {
          setLoading(true);
          setTimeout(() => setLoading(false), 2000);
        }}
      />
      <Button title="Disabled" disabled onPress={() => {}} />
      <Caption>Auto width (fullWidth=false)</Caption>
      <Row>
        <Button title="Save" fullWidth={false} onPress={() => {}} />
        <Button
          title="Cancel"
          variant="outline"
          fullWidth={false}
          onPress={() => {}}
        />
      </Row>
    </Stack>
  );
}

function InputDemo() {
  const [value, setValue] = useState("");
  return (
    <Stack>
      <Input
        label="Email"
        placeholder="name@example.com"
        leftIcon="mail-outline"
        value={value}
        onChangeText={setValue}
        keyboardType="email-address"
        autoCapitalize="none"
        hint="We never share it"
      />
      <Input
        label="Password"
        placeholder="Your password"
        leftIcon="lock-closed-outline"
        showPasswordToggle
        secureTextEntry
      />
      <Input label="Search" placeholder="Search…" rightIcon="search" />
      <Input label="With error" error="This field is required" />
      <Input label="Disabled" disabled value="Locked value" />
      <Input label="Small" size="sm" placeholder="size sm" />
      <Input label="Large" size="lg" placeholder="size lg" />
    </Stack>
  );
}

function TextAreaDemo() {
  const [note, setNote] = useState("");
  return (
    <Stack>
      <TextArea
        label="Notes"
        placeholder="Write something…"
        value={note}
        onChangeText={setNote}
      />
      <TextArea label="Two rows" rows={2} hint="Grows with the content" />
      <TextArea label="With error" rows={2} error="Too short" />
    </Stack>
  );
}

function SwitchDemo() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return (
    <Stack>
      <Switch
        label="Notifications"
        hint="Sent to your email"
        value={a}
        onValueChange={setA}
      />
      <Switch label="Off by default" value={b} onValueChange={setB} />
      <Switch label="Disabled" value disabled onValueChange={() => {}} />
      <Row>
        <Text size="sm">Without a label</Text>
        <Switch value={a} onValueChange={setA} />
      </Row>
    </Stack>
  );
}

function CheckboxDemo() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return (
    <Stack>
      <Checkbox checked={a} onChange={setA} label="I agree to the terms" />
      <Checkbox
        checked={b}
        onChange={setB}
        label="With a hint"
        hint="Optional, you can change it later"
      />
      <Checkbox
        checked
        indeterminate
        onChange={() => {}}
        label="Indeterminate"
      />
      <Checkbox
        checked={false}
        onChange={() => {}}
        label="With error"
        error="You must accept"
      />
      <Checkbox checked disabled onChange={() => {}} label="Disabled" />
      <Row>
        <Checkbox checked size="sm" onChange={() => {}} label="sm" />
        <Checkbox checked size="md" onChange={() => {}} label="md" />
        <Checkbox checked size="lg" onChange={() => {}} label="lg" />
      </Row>
    </Stack>
  );
}

function RadioGroupDemo() {
  const [plan, setPlan] = useState<"free" | "pro" | "team">("free");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  return (
    <Stack>
      <RadioGroup
        label="Plan"
        value={plan}
        onChange={setPlan}
        options={[
          { label: "Free", value: "free" },
          { label: "Pro", value: "pro", hint: "Billed monthly" },
          { label: "Team", value: "team", disabled: true },
        ]}
      />
      <RadioGroup
        label="Horizontal"
        direction="horizontal"
        value={layout}
        onChange={setLayout}
        options={[
          { label: "List", value: "list" },
          { label: "Grid", value: "grid" },
        ]}
      />
      <RadioGroup
        label="With error"
        value={null}
        onChange={() => {}}
        error="Choose one"
        options={[
          { label: "A", value: "a" },
          { label: "B", value: "b" },
        ]}
      />
    </Stack>
  );
}

function ChipDemo() {
  const [filter, setFilter] = useState("open");
  const [tags, setTags] = useState(["design", "mobile", "api"]);
  return (
    <Stack>
      <Caption>Selectable</Caption>
      <Row>
        {["open", "closed", "all"].map((f) => (
          <Chip
            key={f}
            label={f}
            selected={filter === f}
            onPress={() => setFilter(f)}
          />
        ))}
      </Row>
      <Caption>Removable</Caption>
      <Row>
        {tags.map((tag) => (
          <Chip
            key={tag}
            label={tag}
            leftIcon="pricetag-outline"
            onRemove={() => setTags((t) => t.filter((x) => x !== tag))}
          />
        ))}
        {tags.length === 0 ? <Caption>All removed</Caption> : null}
      </Row>
      <Caption>Sizes and disabled</Caption>
      <Row>
        <Chip label="sm" size="sm" onPress={() => {}} />
        <Chip label="md" onPress={() => {}} />
        <Chip label="lg" size="lg" onPress={() => {}} />
        <Chip label="disabled" disabled onPress={() => {}} />
      </Row>
    </Stack>
  );
}

// ─── Display ────────────────────────────────────────────────────
function CardDemo() {
  const { theme } = useTheme();
  return (
    <Stack>
      <Card>
        <Text medium>Default card</Text>
        <Text size="sm" dim>
          Surface color with a border.
        </Text>
      </Card>
      <Card bg={theme.backgroundSecondary} bordered={false}>
        <Text medium>Filled, no border</Text>
      </Card>
      <Card gradient={[theme.primary, theme.primaryDark]}>
        <Text medium style={{ color: palette.white }}>
          Gradient card
        </Text>
      </Card>
      <Card padding={4}>
        <Text size="sm">Custom padding (4)</Text>
      </Card>
    </Stack>
  );
}

function IconDemo() {
  const { theme } = useTheme();
  return (
    <Row>
      <Icon name="home-outline" />
      <Icon name="person-outline" size={24} />
      <Icon name="settings-outline" size={30} color={theme.primary} />
      <Icon name="heart" size={30} color={theme.error} />
      <Icon name="checkmark-circle" size={30} color={theme.success} />
    </Row>
  );
}

function BadgeDemo() {
  return (
    <Stack>
      <Caption>Tones (soft)</Caption>
      <Row>
        <Badge label="Neutral" />
        <Badge label="Primary" tone="primary" />
        <Badge label="Success" tone="success" />
        <Badge label="Warning" tone="warning" />
        <Badge label="Error" tone="error" />
        <Badge label="Info" tone="info" />
      </Row>
      <Caption>Variants</Caption>
      <Row>
        <Badge label="Solid" tone="primary" variant="solid" />
        <Badge label="Outline" tone="primary" variant="outline" />
        <Badge label="With icon" tone="success" leftIcon="checkmark" />
      </Row>
      <Caption>Counts, dots and sizes</Caption>
      <Row>
        <Badge count={7} tone="error" variant="solid" />
        <Badge count={128} tone="error" variant="solid" />
        <Badge dot tone="success" />
        <Badge label="sm" size="sm" />
        <Badge label="md" />
        <Badge label="lg" size="lg" />
      </Row>
    </Stack>
  );
}

function AvatarDemo() {
  return (
    <Stack>
      <Caption>Sizes</Caption>
      <Row>
        <Avatar name="Ada Lovelace" size="sm" />
        <Avatar name="Ada Lovelace" />
        <Avatar name="Ada Lovelace" size="lg" />
        <Avatar name="Ada Lovelace" size="xl" />
      </Row>
      <Caption>Status</Caption>
      <Row>
        <Avatar name="Grace Hopper" status="online" />
        <Avatar name="Alan Turing" status="away" />
        <Avatar name="Linus T" status="busy" />
        <Avatar name="Margaret H" status="offline" />
      </Row>
      <Caption>No name falls back to ?</Caption>
      <Row>
        <Avatar />
      </Row>
    </Stack>
  );
}

// ─── Overlays ───────────────────────────────────────────────────
function DropdownDemo() {
  const [sort, setSort] = useState("Newest");
  return (
    <Stack>
      <Caption>Selection (default trigger)</Caption>
      <Row>
        <Dropdown label={`Sort: ${sort}`} leftIcon="swap-vertical-outline">
          {["Newest", "Oldest", "Name"].map((option) => (
            <DropdownItem
              key={option}
              label={option}
              selected={sort === option}
              onPress={() => setSort(option)}
            />
          ))}
        </Dropdown>
      </Row>
      <Caption>Menu, aligned right with a fixed width</Caption>
      <View style={{ alignItems: "flex-end" }}>
        <Dropdown label="Actions" align="right" panelWidth={200}>
          <DropdownItem label="Edit" icon="create-outline" />
          <DropdownItem label="Share" icon="share-outline" />
          <DropdownItem label="Delete" icon="trash-outline" destructive />
        </Dropdown>
      </View>
      <Caption>Custom trigger and content</Caption>
      <Row>
        <Dropdown
          trigger={({ toggle }) => (
            <Button
              title="Custom trigger"
              variant="outline"
              fullWidth={false}
              onPress={toggle}
            />
          )}
        >
          {(close) => (
            <View style={{ padding: 16, gap: 8 }}>
              <Text size="sm">Any content goes here.</Text>
              <Button title="Done" size="sm" onPress={close} />
            </View>
          )}
        </Dropdown>
      </Row>
      <Caption>
        Opens upward (placement=&quot;top&quot;), panel matches the trigger
      </Caption>
      <Row>
        <Dropdown label="Up" placement="top" panelWidth="trigger">
          <DropdownItem label="One" />
          <DropdownItem label="Two" />
        </Dropdown>
      </Row>
    </Stack>
  );
}

type ModalCase = Pick<
  ModalProps,
  "variant" | "drawerSide" | "showHeader" | "showBackdrop"
> & { label: string };

const MODAL_CASES: ModalCase[] = [
  { label: "Center", variant: "center" },
  { label: "Bottom sheet", variant: "sheet" },
  { label: "Fullscreen", variant: "fullscreen" },
  { label: "Left drawer", variant: "drawer", drawerSide: "left" },
  { label: "Right drawer", variant: "drawer", drawerSide: "right" },
  {
    label: "No header or backdrop",
    variant: "center",
    showHeader: false,
    showBackdrop: false,
  },
];

function ModalDemo() {
  const [active, setActive] = useState<ModalCase | null>(null);
  const close = () => setActive(null);
  return (
    <Stack>
      {MODAL_CASES.map((c) => (
        <Button
          key={c.label}
          title={c.label}
          variant="outline"
          onPress={() => setActive(c)}
        />
      ))}
      <Modal
        visible={active !== null}
        onClose={close}
        variant={active?.variant}
        drawerSide={active?.drawerSide}
        drawerWidth={75}
        showHeader={active?.showHeader}
        showBackdrop={active?.showBackdrop}
        title={active?.label}
      >
        <View style={{ gap: 12 }}>
          <Text size="sm" dim>
            Anything can go in here. The modal only adds the header and the
            backdrop.
          </Text>
          <Input label="Title" placeholder="Try the keyboard" />
          <Button
            title="Toast above the modal"
            variant="outline"
            onPress={() => toast.info("Visible above the modal")}
          />
          <Button title="Close" onPress={close} />
        </View>
      </Modal>
    </Stack>
  );
}

function ToastDemo() {
  return (
    <Stack>
      <Caption>Types</Caption>
      <Row>
        <Button
          title="Success"
          size="sm"
          fullWidth={false}
          onPress={() => toast.success("Saved", "Your changes are live.")}
        />
        <Button
          title="Error"
          size="sm"
          fullWidth={false}
          onPress={() => toast.error("Could not save")}
        />
        <Button
          title="Warning"
          size="sm"
          fullWidth={false}
          onPress={() => toast.warning("Low storage")}
        />
        <Button
          title="Info"
          size="sm"
          fullWidth={false}
          onPress={() => toast.info("Heads up")}
        />
      </Row>
      <Caption>Details, status badge and action</Caption>
      <Button
        title="Full error toast"
        variant="outline"
        onPress={() =>
          toast.warning("Validation Error", "The email field is required.", {
            details: [
              "The password must be at least 8 characters",
              "The name is too long",
              "The phone number is invalid",
              "One more",
            ],
            meta: "422",
            duration: 8000,
            action: { label: "Fix now", onPress: () => {} },
          })
        }
      />
      <Caption>Stays until dismissed (duration 0)</Caption>
      <Button
        title="Sticky toast"
        variant="outline"
        onPress={() =>
          toast.show({
            type: "info",
            title: "Stays until you dismiss it",
            message: "Tap it, swipe it sideways, or press the close icon.",
            duration: 0,
          })
        }
      />
    </Stack>
  );
}

function SkeletonDemo() {
  const { spacing } = useTheme();
  return (
    <Stack>
      <Caption>Bars and a circle</Caption>
      <Card
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}
      >
        <Skeleton circle height={44} />
        <View style={{ flex: 1, gap: spacing.xs + 2 }}>
          <Skeleton width="45%" height={16} />
          <Skeleton width="70%" />
        </View>
      </Card>
      <Caption>SkeletonText, sized like the text it replaces</Caption>
      <SkeletonText lines={3} />
      <SkeletonText lines={2} size="xs" />
    </Stack>
  );
}

function OtpDemo() {
  const [code, setCode] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  return (
    <Stack>
      <Caption>Six digits, with onComplete</Caption>
      <OtpInput
        label="Verification code"
        hint="Type or paste the code"
        value={code}
        onChange={(value) => {
          setCode(value);
          setDone(null);
        }}
        onComplete={setDone}
      />
      <Caption>
        {done ? `Completed: ${done}` : "Waiting for the last digit"}
      </Caption>
      <Caption>Four digits, secure, small</Caption>
      <OtpInput length={4} secure size="sm" value={pin} onChange={setPin} />
      <Caption>Error</Caption>
      <OtpInput
        value="123"
        onChange={() => {}}
        error="That code is not right"
      />
      <Caption>Disabled</Caption>
      <OtpInput value="12" onChange={() => {}} disabled />
    </Stack>
  );
}

const DEMO_HTML =
  "<p>Select a word and use the <b>toolbar</b>: <i>italic</i>, <u>underline</u>, a list, a link, a color or a size.</p><ul><li>One</li><li>Two</li></ul>";

function RichTextDemo() {
  const [open, setOpen] = useState(false);
  const [html, setHtml] = useState(DEMO_HTML);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <Stack>
      <Caption>
        The editor opens in a full-screen modal. What you write is shown below
        with RichText.
      </Caption>
      <Button
        title="Open the editor"
        variant="outline"
        onPress={() => setOpen(true)}
      />
      <Card>
        <RichText html={html} horizontalPadding={64} />
      </Card>
      <Modal
        visible={open}
        onClose={() => setOpen(false)}
        variant="fullscreen"
        title="RichTextEditor"
        contentPadding={0}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 12 }}
        >
          <RichTextEditor
            label="Description"
            hint="The image button appears because onPickImage is passed"
            placeholder="Write something"
            value={html}
            onChange={setHtml}
            scrollViewRef={scrollRef}
            onPickImage={async () => {
              const [asset] = await pickMedia({ type: "image", base64: true });
              return asset?.base64
                ? { base64: asset.base64, mimeType: asset.mimeType }
                : null;
            }}
          />
          <Button title="Done" onPress={() => setOpen(false)} />
        </ScrollView>
      </Modal>
    </Stack>
  );
}

const SAMPLE_HTML =
  '<p>Plain text with <strong>bold</strong>, <em>italic</em> and <a href="https://expo.dev">a link</a>.</p><ul><li>A bullet</li><li>Another bullet</li></ul><ol><li>First</li><li>Second</li></ol><blockquote>A quoted line.</blockquote><hr/><p style="text-align:center">Centered text</p>';

function RichTextRenderDemo() {
  return (
    <Stack>
      <Caption>An HTML string rendered as native text</Caption>
      <Card>
        <RichText html={SAMPLE_HTML} horizontalPadding={64} />
      </Card>
    </Stack>
  );
}

type ListCase = "infinite" | "pages" | "empty" | "error";
const LIST_CASES: ListCase[] = ["infinite", "pages", "empty", "error"];
const LIST_TOTAL = 35;
const LIST_PAGE_SIZE = 8;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The list runs on fake data in a full-screen modal, so it is not nested in this ScrollView. */
function ListScenario({ scenario }: { scenario: ListCase }) {
  const [loading, setLoading] = useState(true);
  const [count, setCount] = useState(10);
  const [fetching, setFetching] = useState(false);
  const [page, setPage] = useState(1);
  const [pageLoading, setPageLoading] = useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, [loading]);

  const reload = async () => {
    setLoading(true);
    await wait(800);
    setLoading(false);
  };

  const rows = (from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from) }, (_, i) => ({
      id: from + i + 1,
    }));
  const renderItem = ({ item }: { item: { id: number } }) => (
    <Card>
      <Text medium>Item {item.id}</Text>
      <Text size="sm" dim>
        A row of the demo list
      </Text>
    </Card>
  );

  if (scenario === "pages") {
    const pageCount = Math.ceil(LIST_TOTAL / LIST_PAGE_SIZE);
    const from = (page - 1) * LIST_PAGE_SIZE;
    return (
      <List
        mode="pages"
        data={
          loading ? [] : rows(from, Math.min(LIST_TOTAL, from + LIST_PAGE_SIZE))
        }
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        isLoading={loading}
        page={page}
        pageCount={pageCount}
        isPageLoading={pageLoading}
        onPageChange={async (next) => {
          setPageLoading(true);
          await wait(500);
          setPage(next);
          setPageLoading(false);
        }}
        onRefresh={reload}
      />
    );
  }

  return (
    <List
      data={
        loading || scenario === "empty" || scenario === "error"
          ? []
          : rows(0, count)
      }
      keyExtractor={(item) => String(item.id)}
      renderItem={renderItem}
      isLoading={loading}
      isError={!loading && scenario === "error"}
      onRetry={reload}
      onRefresh={reload}
      hasNextPage={count < LIST_TOTAL}
      isFetchingNextPage={fetching}
      onLoadMore={async () => {
        setFetching(true);
        await wait(700);
        setCount((c) => Math.min(LIST_TOTAL, c + 10));
        setFetching(false);
      }}
    />
  );
}

function ListDemo() {
  const [scenario, setScenario] = useState<ListCase>("infinite");
  const [open, setOpen] = useState(false);
  return (
    <Stack>
      <Caption>Pick a case, then open it. The data is fake.</Caption>
      <Row>
        {LIST_CASES.map((c) => (
          <Chip
            key={c}
            label={c}
            selected={scenario === c}
            onPress={() => setScenario(c)}
          />
        ))}
      </Row>
      <Button
        title="Open the list"
        variant="outline"
        onPress={() => setOpen(true)}
      />
      <Modal
        visible={open}
        onClose={() => setOpen(false)}
        variant="fullscreen"
        title={scenario}
        contentPadding={0}
      >
        <View style={{ flex: 1, padding: 16 }}>
          {open ? <ListScenario scenario={scenario} /> : null}
        </View>
      </Modal>
    </Stack>
  );
}

function RefreshScrollDemo() {
  const [open, setOpen] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());
  return (
    <Stack>
      <Caption>
        Pull down inside the screen. The refresh takes a second.
      </Caption>
      <Button
        title="Open the screen"
        variant="outline"
        onPress={() => setOpen(true)}
      />
      <Modal
        visible={open}
        onClose={() => setOpen(false)}
        variant="fullscreen"
        title="RefreshScrollView"
        contentPadding={0}
      >
        <RefreshScrollView
          onRefresh={async () => {
            await wait(1000);
            setRefreshedAt(new Date());
          }}
          contentContainerStyle={{ padding: 16, gap: 12 }}
        >
          <Card>
            <Text medium>Last refreshed</Text>
            <Text size="sm" dim>
              {refreshedAt.toLocaleTimeString()}
            </Text>
          </Card>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Card key={n}>
              <Text>Section {n}</Text>
            </Card>
          ))}
        </RefreshScrollView>
      </Modal>
    </Stack>
  );
}

function Thumbs({ assets }: { assets: MediaAsset[] }) {
  const { radius, spacing } = useTheme();
  if (assets.length === 0) return null;
  return (
    <Row>
      {assets.map((asset) =>
        asset.type === "image" ? (
          <Image
            key={asset.uri}
            source={{ uri: asset.uri }}
            style={{ width: 72, height: 72, borderRadius: radius.md }}
          />
        ) : (
          <Text key={asset.uri} size="xs" dim style={{ padding: spacing.sm }}>
            {asset.type === "video"
              ? `Video ${Math.round(asset.duration ?? 0)}s`
              : `${asset.fileName ?? "File"} · ${Math.round((asset.fileSize ?? 0) / 1024)} KB`}
          </Text>
        ),
      )}
    </Row>
  );
}

function PickMediaDemo() {
  const [type, setType] = useState<"image" | "video" | "all" | "file">("image");
  const [multiple, setMultiple] = useState(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  return (
    <Stack>
      <RadioGroup
        label="type"
        direction="horizontal"
        value={type}
        onChange={setType}
        options={[
          { value: "image", label: "image" },
          { value: "video", label: "video" },
          { value: "all", label: "all" },
          { value: "file", label: "file" },
        ]}
      />
      <Switch label="multiple" value={multiple} onValueChange={setMultiple} />
      <Button
        title="Pick"
        variant="outline"
        onPress={async () => {
          const picked = await pickMedia({ type, multiple });
          if (picked.length > 0) setAssets(picked);
        }}
      />
      <Thumbs assets={assets} />
    </Stack>
  );
}

function CameraDemo() {
  const [open, setOpen] = useState(false);
  const [modes, setModes] = useState<"photo" | "both">("photo");
  const [preview, setPreview] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const cameraModes: CameraMode[] =
    modes === "both" ? ["photo", "video"] : ["photo"];
  return (
    <Stack>
      <RadioGroup
        label="modes"
        direction="horizontal"
        value={modes}
        onChange={setModes}
        options={[
          { value: "photo", label: "photo" },
          { value: "both", label: "photo and video" },
        ]}
      />
      <Switch label="preview" value={preview} onValueChange={setPreview} />
      <Switch label="gallery" value={gallery} onValueChange={setGallery} />
      <Button
        title="Open the camera"
        variant="outline"
        onPress={() => setOpen(true)}
      />
      <Thumbs assets={assets} />
      <CameraModal
        visible={open}
        onClose={() => setOpen(false)}
        onCapture={setAssets}
        modes={cameraModes}
        preview={preview}
        gallery={gallery}
      />
    </Stack>
  );
}

function MapDisplayDemo() {
  const [interactive, setInteractive] = useState(false);
  return (
    <Stack>
      <Switch
        label="interactive"
        value={interactive}
        onValueChange={setInteractive}
      />
      <MapDisplay
        pin={{ lat: 48.8584, lng: 2.2945 }}
        interactive={interactive}
        height={200}
      />
    </Stack>
  );
}

function MapPickerDemo() {
  const [open, setOpen] = useState(false);
  const [locate, setLocate] = useState(true);
  const [search, setSearch] = useState(true);
  const [address, setAddress] = useState(true);
  const [place, setPlace] = useState<PickedLocation | null>(null);
  return (
    <Stack>
      <Switch label="locate" value={locate} onValueChange={setLocate} />
      <Switch label="search" value={search} onValueChange={setSearch} />
      <Switch label="address" value={address} onValueChange={setAddress} />
      <Button
        title="Pick a location"
        variant="outline"
        onPress={() => setOpen(true)}
      />
      {place ? (
        <>
          <Caption>
            {place.address ??
              `${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`}
          </Caption>
          <MapDisplay pin={place} height={160} />
        </>
      ) : null}
      <MapPickerModal
        visible={open}
        onClose={() => setOpen(false)}
        onConfirm={setPlace}
        initial={place}
        locate={locate}
        search={search}
        address={address}
      />
    </Stack>
  );
}

function ScannerDemo() {
  const [variant, setVariant] = useState<"qr" | "barcode" | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  return (
    <Stack>
      <Row>
        <Button
          title="Scan a QR code"
          variant="outline"
          fullWidth={false}
          onPress={() => setVariant("qr")}
        />
        <Button
          title="Scan a barcode"
          variant="outline"
          fullWidth={false}
          onPress={() => setVariant("barcode")}
        />
      </Row>
      {result ? (
        <Card>
          <Text semibold>{result.type}</Text>
          <Text dim>{result.data}</Text>
        </Card>
      ) : null}
      <ScannerModal
        visible={variant !== null}
        variant={variant ?? "qr"}
        onClose={() => setVariant(null)}
        onScan={setResult}
      />
    </Stack>
  );
}

/** Demo per ComponentDoc id. A missing entry just shows no examples. */
export const COMPONENT_DEMOS: Record<string, React.ComponentType> = {
  theme: ThemeDemo,
  text: TextDemo,
  sizes: SizesDemo,
  button: ButtonDemo,
  input: InputDemo,
  textArea: TextAreaDemo,
  switch: SwitchDemo,
  checkbox: CheckboxDemo,
  radioGroup: RadioGroupDemo,
  chip: ChipDemo,
  card: CardDemo,
  icon: IconDemo,
  badge: BadgeDemo,
  avatar: AvatarDemo,
  skeleton: SkeletonDemo,
  list: ListDemo,
  refreshScrollView: RefreshScrollDemo,
  otpInput: OtpDemo,
  richTextEditor: RichTextDemo,
  richText: RichTextRenderDemo,
  pickMedia: PickMediaDemo,
  dropdown: DropdownDemo,
  modal: ModalDemo,
  cameraModal: CameraDemo,
  mapDisplay: MapDisplayDemo,
  mapPickerModal: MapPickerDemo,
  scannerModal: ScannerDemo,
  toast: ToastDemo,
};

import React from "react";
import {
  Card,
  Flex,
  Text,
  Badge,
  IconButton,
} from "@radix-ui/themes";
import type { LiveData, PingStat, Record } from "../types/LiveData";
import UsageBar from "./UsageBar";
import Flag from "./Flag";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import Tips from "./ui/tips";

import { formatBytes, formatUptime } from "@/utils/unitHelper";
import { resolveLifetime } from "@/utils/lifetime";
import { resolveRoute, type Carrier, type RouteMap } from "@/utils/route";

interface NodeProps {
  basic: NodeBasicInfo;
  live: Record | undefined;
  online: boolean;
}
const Node = React.memo(({ basic, live, online }: NodeProps) => {
  const [t] = useTranslation();
  const { publicInfo } = usePublicInfo();
  const defaultLive = {
    cpu: { usage: 0 },
    ram: { used: 0 },
    disk: { used: 0 },
    network: { up: 0, down: 0, totalUp: 0, totalDown: 0 },
  } as Record;

  const liveData = online && live ? live : defaultLive;

  const memoryUsagePercent = basic.mem_total
    ? (liveData.ram.used / basic.mem_total) * 100
    : 0;
  const diskUsagePercent = basic.disk_total
    ? (liveData.disk.used / basic.disk_total) * 100
    : 0;

  const uploadSpeed = formatBytes(liveData.network.up);
  const downloadSpeed = formatBytes(liveData.network.down);
  const totalUpload = formatBytes(liveData.network.totalUp);
  const totalDownload = formatBytes(liveData.network.totalDown);
  const cpuName = basic.cpu_name?.trim() || "CPU";
  const cpuCoreLabel = basic.cpu_cores > 0 ? `x${basic.cpu_cores}` : "";
  const cpuDetails = cpuCoreLabel ? `${cpuName} (${cpuCoreLabel})` : cpuName;
  const trafficUsagePercent = getTrafficPercentage(
    liveData.network.totalUp,
    liveData.network.totalDown,
    basic.traffic_limit,
    basic.traffic_limit_type ?? "sum",
  );
  const trafficUsed = getTrafficUsed(
    liveData.network.totalUp,
    liveData.network.totalDown,
    basic.traffic_limit_type ?? "sum",
  );
  const uptime = online ? formatUptime(liveData.uptime, t) : "-";
  const compactUptime = online ? formatCompactUptime(liveData.uptime, t) : "-";
  // 存续时长：从购买时间算起，不受重启影响
  const lifetime = resolveLifetime(basic, publicInfo?.theme_settings, t);
  return (
    <Card
      id={basic.uuid}
      className={`node-card ${online ? "node-card--online" : "node-card--offline"}`}
    >
      <Flex direction="column" gap="2" className="node-card-layout">
        <Flex
          justify="between"
          align="center"
          className="node-card-header"
        >
          <Flex
            justify="start"
            align="center"
            className="node-card-identity"
            style={{ flex: 1, minWidth: 0 }}
          >
            <div className="node-card-flag">
              <Flag flag={basic.region} />
            </div>
            <Link
              to={`/instance/${basic.uuid}`}
              className="node-card-title-link"
              style={{ flex: 1, minWidth: 0 }}
            >
              <span className="node-card-name" title={basic.name}>
                {basic.name}
              </span>
            </Link>
          </Flex>
          <Flex
            gap="2"
            align="center"
            className="node-card-actions"
            style={{ flex: "none" }}
          >
            {live?.message && <Tips color="#CE282E">{live.message}</Tips>}
            <MiniPingChartFloat
              uuid={basic.uuid}
              hours={24}
              trigger={
                <IconButton
                  variant="ghost"
                  size="1"
                  className="node-chart-button"
                  aria-label={t("nodeCard.clickToViewPing")}
                >
                  <TrendingUp size="14" />
                </IconButton>
              }
            />
            <Badge
              color="gray"
              variant="soft"
              className={`node-status-badge node-status-badge--${online ? "online" : "offline"}`}
            >
              <span className="node-status-dot" aria-hidden="true" />
              {online ? t("nodeCard.online") : t("nodeCard.offline")}
            </Badge>
          </Flex>
        </Flex>

        <div className="node-system-summary">
          <div className="node-system-item node-system-item--uptime">
            <Clock3 size={14} aria-hidden="true" />
            <span className="node-system-label">{t("nodeCard.uptime")}</span>
            <span
              className="node-system-value"
              title={`${t("nodeCard.uptime")}: ${uptime}`}
            >
              {compactUptime}
            </span>
          </div>
          <div className="node-system-item node-system-item--os">
            <span className="node-system-label">OS</span>
            <span className="node-system-value" title={`${getOSName(basic.os)} / ${basic.arch}`}>
              <img
                src={getOSImage(basic.os)}
                alt=""
                loading="lazy"
                decoding="async"
                className="node-system-os-icon"
              />
              <span className="node-system-os-text">
                {getOSName(basic.os)} / {basic.arch}
              </span>
            </span>
          </div>
        </div>

        <Flex direction="column" gap="2" className="node-card-body">
          <div
            className={`node-resource-grid ${
              basic.traffic_limit > 0 ? "node-resource-grid--with-traffic" : ""
            }`}
          >
            <NodeResourceMetric
              label={t("nodeCard.cpu")}
              value={liveData.cpu.usage}
              detail={cpuCoreLabel || "CPU"}
              title={cpuDetails}
            />
            <NodeResourceMetric
              label={t("nodeCard.ram")}
              value={memoryUsagePercent}
              detail={formatResourceUsage(
                liveData.ram.used,
                basic.mem_total,
                true,
              )}
              title={`${t("nodeCard.ram")}: ${formatResourceUsage(liveData.ram.used, basic.mem_total)}`}
            />
            <NodeResourceMetric
              label={t("nodeCard.disk")}
              value={diskUsagePercent}
              detail={formatResourceUsage(
                liveData.disk.used,
                basic.disk_total,
                true,
              )}
              title={`${t("nodeCard.disk")}: ${formatResourceUsage(liveData.disk.used, basic.disk_total)}`}
            />
            {basic.traffic_limit > 0 && (
              <NodeResourceMetric
                label={t("nodeCard.totalTraffic")}
                value={trafficUsagePercent}
                detail={`${formatBytes(trafficUsed)} / ${formatBytes(basic.traffic_limit)}`}
                title={`${t("nodeCard.totalTraffic")}: ${formatBytes(trafficUsed)} / ${formatBytes(basic.traffic_limit)}`}
              />
            )}
          </div>

          <section
            className="node-network-section"
            aria-label={t("nodeCard.networkTraffic")}
          >
            <div className="node-network-grid">
              <NetworkMetric
                direction="up"
                label={t("nodeCard.networkUploadSpeed")}
                speed={`${uploadSpeed}/s`}
                totalLabel={t("nodeCard.totalUpload")}
                total={totalUpload}
              />
              <NetworkMetric
                direction="down"
                label={t("nodeCard.networkDownloadSpeed")}
                speed={`${downloadSpeed}/s`}
                totalLabel={t("nodeCard.totalDownload")}
                total={totalDownload}
              />
            </div>
          </section>

          <CarrierLossOverview
            ping={liveData.ping}
            online={online}
            routeAuto={basic.route_auto}
            routeManual={basic.route_manual}
          />
        </Flex>
        <NodeCardFooter
          basic={basic}
          lifetime={lifetime}
          showIpTags={!!publicInfo?.theme_settings?.showIpTagsInCard}
        />
      </Flex>
    </Card>
  );
});

export default Node;

function formatCompactUptime(seconds: number, t: TFunction) {
  if (!Number.isFinite(seconds) || seconds <= 0) return formatUptime(seconds, t);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days}${t("nodeCard.time_day")}${hours}${t("nodeCard.time_hour")}`;
  if (hours) return `${hours}${t("nodeCard.time_hour")}${minutes}${t("nodeCard.time_minute")}`;
  return formatUptime(seconds, t);
}

const byteUnits = ["B", "KB", "MB", "GB", "TB", "PB"];

function formatResourceUsage(
  usedBytes: number,
  totalBytes: number,
  compact = false,
) {
  const safeUsed = Number.isFinite(usedBytes) ? Math.max(usedBytes, 0) : 0;
  const safeTotal = Number.isFinite(totalBytes) ? Math.max(totalBytes, 0) : 0;
  const unitBasis = safeTotal || safeUsed;
  const unitIndex = unitBasis
    ? Math.min(
        Math.floor(Math.log(unitBasis) / Math.log(1024)),
        byteUnits.length - 1,
      )
    : 0;
  const divisor = 1024 ** unitIndex;

  const formatValue = (bytes: number) => {
    const size = bytes / divisor;
    if (unitIndex === 0) return Math.round(size).toString();
    if (compact && size >= 100) return Math.round(size).toString();
    const formatted =
      unitIndex >= 2 && bytes >= 1024 ** 3
        ? size.toFixed(2)
        : size > 99.99
          ? size.toFixed(1)
          : size.toFixed(2);
    return compact ? formatted.replace(/\.0+$|(?<=\.[0-9])0$/, "") : formatted;
  };

  const separator = compact ? "/" : " / ";
  const unitSeparator = compact ? "" : " ";
  return `${formatValue(safeUsed)}${separator}${formatValue(safeTotal)}${unitSeparator}${byteUnits[unitIndex]}`;
}

function NodeResourceMetric({
  label,
  value,
  detail,
  title,
}: {
  label: string;
  value: number;
  detail: string;
  title?: string;
}) {
  return (
    <div className="node-resource-metric" title={title}>
      <UsageBar label={label} value={value} />
      <Text as="div" size="1" color="gray" className="node-resource-detail">
        {detail}
      </Text>
    </div>
  );
}

function NetworkMetric({
  direction,
  label,
  speed,
  totalLabel,
  total,
}: {
  direction: "up" | "down";
  label: string;
  speed: string;
  totalLabel: string;
  total: string;
}) {
  const Icon = direction === "up" ? ArrowUp : ArrowDown;

  return (
    <div
      className={`node-network-metric node-network-metric--${direction}`}
      title={`${label}: ${speed} · ${totalLabel}: ${total}`}
    >
      <span className="node-network-icon" aria-hidden="true">
        <Icon size={14} strokeWidth={2.4} />
      </span>
      <span className="node-network-copy">
        <span className="node-network-speed" aria-label={`${label}: ${speed}`}>
          {speed}
        </span>
        <span className="node-network-total">
          <span>{totalLabel}</span>
          <strong>{total}</strong>
        </span>
      </span>
    </div>
  );
}

/** 存续时长：满一天只显示天数，保证底栏一行放得下 */
function formatLifetimeShort(seconds: number, t: TFunction) {
  const days = Math.floor(seconds / 86400);
  return days >= 1
    ? `${days}${t("nodeCard.time_day")}`
    : formatCompactUptime(seconds, t);
}

/** 卡片底栏：单行、中性色胶囊，仅临近到期时着色 */
function NodeCardFooter({
  basic,
  lifetime,
  showIpTags,
}: {
  basic: NodeBasicInfo;
  lifetime: Lifetime | null;
  showIpTags: boolean;
}) {
  const [t] = useTranslation();
  const hasPrice = basic.price !== 0;
  const expiry = hasPrice ? getExpiryInfo(basic.expired_at, t) : null;
  const priceText = hasPrice
    ? `${basic.price === -1 ? t("common.free") : `${basic.currency}${basic.price}`}/${formatBillingCycle(basic.billing_cycle, t)}`
    : null;
  const customTags = parseCustomTags(basic.tags);

  const pills: React.ReactNode[] = [];
  if (showIpTags && hasPrice && basic.ipv4) {
    pills.push(<span key="v4" className="node-pill">V4</span>);
  }
  if (showIpTags && hasPrice && basic.ipv6) {
    pills.push(<span key="v6" className="node-pill">V6</span>);
  }
  if (priceText) {
    pills.push(
      <span key="price" className="node-pill node-pill--strong" title={priceText}>
        {priceText}
      </span>,
    );
  }
  if (expiry) {
    pills.push(
      <span
        key="expiry"
        className={`node-pill node-pill--${expiry.level}`}
        title={`${expiry.label} · ${String(basic.expired_at).slice(0, 10)}`}
      >
        {expiry.label}
      </span>,
    );
  }

  const trailing: React.ReactNode[] = [];
  if (lifetime) {
    trailing.push(
      <span
        key="lifetime"
        className="node-pill node-pill--shrink"
        title={lifetime.title}
      >
        <CalendarClock size={11} aria-hidden="true" />
        <span className="node-pill-text">
          {t("nodeCard.lifetime")}
          <span className="node-pill-value">
            {formatLifetimeShort(lifetime.seconds, t)}
          </span>
        </span>
      </span>,
    );
  }
  if (basic.auto_renewal) {
    trailing.push(
      <span key="renewal" className="node-pill" title={t("common.auto_renewal")}>
        <RefreshCw size={10} aria-hidden="true" />
        {t("common.auto_renewal")}
      </span>,
    );
  }
  customTags.forEach(({ text, color }, index) =>
    trailing.push(
      <span
        key={`tag-${index}`}
        className="node-pill node-pill--shrink"
        style={
          color && color !== "gray"
            ? { color: `var(--${color}-11)`, background: `var(--${color}-a3)` }
            : undefined
        }
        title={text}
      >
        <span className="node-pill-text">{text}</span>
      </span>,
    ),
  );

  if (!pills.length && !trailing.length) return null;

  return (
    <div className="node-card-footer">
      {pills}
      {trailing.length > 0 && (
        <span className="node-card-footer-end">{trailing}</span>
      )}
    </div>
  );
}

type CarrierLossOverviewProps = {
  ping: { [taskId: string]: PingStat } | undefined;
  online: boolean;
  routeAuto?: RouteMap;
  routeManual?: RouteMap;
};

const carriers: Array<{
  key: Carrier;
  namePattern: RegExp;
}> = [
  { key: "mobile", namePattern: /移动|mobile|cmcc/i },
  { key: "unicom", namePattern: /联通|unicom|cucc/i },
  { key: "telecom", namePattern: /电信|telecom|ctcc/i },
];

const formatLossRate = (loss: number) => {
  if (loss === 0) return "0%";
  if (loss > 0 && loss < 0.1) return "<0.1%";
  return `${loss.toFixed(loss >= 10 ? 0 : 1)}%`;
};

const formatLatency = (latency: number) => `${Math.round(latency)}ms`;

type Tone = "good" | "warning" | "critical" | "unavailable";

const getLossTone = (loss: number | null, online: boolean): Tone => {
  if (!online || loss === null) return "unavailable";
  if (loss > 5) return "critical";
  if (loss >= 1) return "warning";
  return "good";
};

const getLatencyTone = (latency: number | null, online: boolean): Tone => {
  if (!online || latency === null) return "unavailable";
  if (latency > 300) return "critical";
  if (latency >= 150) return "warning";
  return "good";
};

const toneRank: { [tone in Tone]: number } = {
  unavailable: 0,
  good: 1,
  warning: 2,
  critical: 3,
};

const worseTone = (a: Tone, b: Tone): Tone =>
  toneRank[a] >= toneRank[b] ? a : b;

const average = (values: number[]) =>
  values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null;

const CarrierLossOverview = React.memo(
  ({ ping, online, routeAuto, routeManual }: CarrierLossOverviewProps) => {
    const [t] = useTranslation();
    const stats = Object.values(ping ?? {});

    return (
      <section
        className="node-carrier-loss"
        aria-label={t("nodeCard.carrierLossTitle")}
      >
        <div className="node-section-heading">
          <span>{t("nodeCard.carrierLossTitle")}</span>
          <span className="node-section-meta">
            {t("nodeCard.carrierLossWindow")}
          </span>
        </div>
        <div className="node-carrier-loss-grid">
          {carriers.map(({ key, namePattern }) => {
            const carrierStats = stats.filter(
              (stat) =>
                namePattern.test(stat.name) && Number.isFinite(stat.loss),
            );
            const loss = average(carrierStats.map((stat) => stat.loss));
            // avg is 0 when every sample in the window was lost
            const latency = average(
              carrierStats
                .filter((stat) => Number.isFinite(stat.avg) && stat.avg > 0)
                .map((stat) => stat.avg),
            );
            const lossTone = getLossTone(loss, online);
            const latencyTone = getLatencyTone(latency, online);
            const tone = worseTone(lossTone, latencyTone);
            const lossValue =
              online && loss !== null ? formatLossRate(loss) : "--";
            const latencyValue =
              online && latency !== null ? formatLatency(latency) : "--";
            const label = t(`nodeCard.carrier.${key}`);
            const stateLabel = online
              ? loss === null
                ? t("nodeCard.carrierLossNoData", { carrier: label })
                : t("nodeCard.carrierLossValue", {
                    carrier: label,
                    latency: latencyValue,
                    loss: lossValue,
                  })
              : t("nodeCard.carrierLossOffline", { carrier: label });
            const route = resolveRoute(key, routeAuto, routeManual);
            const routeLabel = route
              ? ` · ${t(route.manual ? "nodeCard.routeManual" : "nodeCard.routeAuto", { route: route.label })}`
              : "";

            return (
              <div
                key={key}
                className={`node-carrier-loss-card node-carrier-loss-card--${tone}`}
                role="group"
                aria-label={`${stateLabel}${routeLabel}`}
                title={`${stateLabel} · ${t("nodeCard.carrierLossWindow")}${routeLabel}`}
              >
                <span className="node-carrier-loss-chip" aria-hidden="true">
                  {label}
                </span>
                <span className="node-carrier-loss-copy">
                  <span
                    className={`node-carrier-loss-latency node-carrier-tone--${latencyTone}`}
                  >
                    {latencyValue}
                  </span>
                  <span className="node-carrier-loss-sub">
                    {t("nodeCard.carrierLossLabel")}
                    <span
                      className={`node-carrier-loss-value node-carrier-tone--${lossTone}`}
                    >
                      {lossValue}
                    </span>
                  </span>
                  {route && (
                    <span
                      className={`node-carrier-route${route.premium ? " node-carrier-route--premium" : ""}`}
                    >
                      {route.short}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    );
  },
);

type NodeGridProps = {
  nodes: NodeBasicInfo[];
  liveData: LiveData;
};

import { Box } from "@radix-ui/themes";
import { Link } from "react-router-dom";
import type { NodeBasicInfo } from "@/contexts/NodeListContext";
import {
  formatBillingCycle,
  getExpiryInfo,
  parseCustomTags,
} from "./PriceTags";
import type { Lifetime } from "@/utils/lifetime";
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  RefreshCw,
  Clock3,
  TrendingUp,
} from "lucide-react";
import MiniPingChartFloat from "./MiniPingChartFloat";
import { getOSImage, getOSName } from "@/utils/osImageHelper";
import { usePublicInfo } from "@/contexts/PublicInfoContext";
import { compareNodesByAdminOrder } from "@/utils/nodeOrder";
import "./Node.css";
export const NodeGrid = ({ nodes, liveData }: NodeGridProps) => {
  // 确保liveData是有效的
  const onlineNodes = liveData && liveData.online ? liveData.online : [];

  const sortedNodes = [...nodes].sort(compareNodesByAdminOrder);

  return (
    <Box className="node-grid">
      {sortedNodes.map((node) => {
        const isOnline = onlineNodes.includes(node.uuid);
        const nodeData =
          liveData && liveData.data ? liveData.data[node.uuid] : undefined;

        return (
          <Node
            key={node.uuid}
            basic={node}
            live={nodeData}
            online={isOnline}
          />
        );
      })}
    </Box>
  );
};

function getTrafficPercentage(
  totalUp: number,
  totalDown: number,
  limit: number,
  type: "max" | "min" | "sum" | "up" | "down",
) {
  if (limit === 0) return 0;
  switch (type) {
    case "max":
      return (Math.max(totalUp, totalDown) / limit) * 100;
    case "min":
      return (Math.min(totalUp, totalDown) / limit) * 100;
    case "sum":
      return ((totalUp + totalDown) / limit) * 100;
    case "up":
      return (totalUp / limit) * 100;
    case "down":
      return (totalDown / limit) * 100;
    default:
      return 0;
  }
}

function getTrafficUsed(
  totalUp: number,
  totalDown: number,
  type: "max" | "min" | "sum" | "up" | "down",
) {
  switch (type) {
    case "max":
      return Math.max(totalUp, totalDown);
    case "min":
      return Math.min(totalUp, totalDown);
    case "up":
      return totalUp;
    case "down":
      return totalDown;
    case "sum":
    default:
      return totalUp + totalDown;
  }
}

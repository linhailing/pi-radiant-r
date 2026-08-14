import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	CONFIG_DIR_NAME,
	VERSION,
	getAgentDir,
	type ExtensionAPI,
	type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

type HeaderColor = "accent" | "text" | "muted" | "dim" | "success" | "warning";
type HeaderAlign = "left" | "center" | "right";
type ConfigScope = "global" | "project";

interface HeaderConfig {
	text: string;
	subtitle: string;
	color: HeaderColor;
	align: HeaderAlign;
	border: boolean;
	showVersion: boolean;
	showModel: boolean;
	showThinking: boolean;
	showCwd: boolean;
	sideBySide: boolean;
}

const DEFAULT_CONFIG: HeaderConfig = {
	text: "R",
	subtitle: "Ready to build",
	color: "accent",
	align: "center",
	border: true,
	showVersion: true,
	showModel: true,
	showThinking: true,
	showCwd: true,
	sideBySide: true,
};

function projectConfigPath(ctx: ExtensionContext): string {
	return join(ctx.cwd, CONFIG_DIR_NAME, "radiant-r.json");
}

function globalConfigPath(): string {
	return join(getAgentDir(), "radiant-r.json");
}

function readConfig(path: string): Partial<HeaderConfig> {
	try {
		return JSON.parse(readFileSync(path, "utf8")) as Partial<HeaderConfig>;
	} catch {
		return {};
	}
}

function loadConfig(ctx: ExtensionContext): HeaderConfig {
	const global = readConfig(globalConfigPath());
	const project = ctx.isProjectTrusted()
		? readConfig(projectConfigPath(ctx))
		: {};
	return { ...DEFAULT_CONFIG, ...global, ...project };
}

function saveConfig(
	ctx: ExtensionContext,
	config: HeaderConfig,
	scope: ConfigScope,
): void {
	const path =
		scope === "project" ? projectConfigPath(ctx) : globalConfigPath();
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

function parseScopedValue(args: string): { scope: ConfigScope; value: string } {
	const trimmed = args.trim();
	if (trimmed.startsWith("--project ")) {
		return { scope: "project", value: trimmed.slice(10).trim() };
	}
	return { scope: "global", value: trimmed };
}

function alignText(text: string, width: number, align: HeaderAlign): string {
	const clipped = truncateToWidth(text, Math.max(0, width), "…");
	const padding = Math.max(0, width - visibleWidth(clipped));
	if (align === "left") return clipped + " ".repeat(padding);
	if (align === "right") return " ".repeat(padding) + clipped;
	const left = Math.floor(padding / 2);
	return " ".repeat(left) + clipped + " ".repeat(padding - left);
}

function renderRLogo(theme: ExtensionContext["ui"]["theme"]): string[] {
	const face = (text: string) => theme.fg("accent", text);
	const side = (text: string) => theme.fg("muted", text);
	const shadow = (text: string) => theme.fg("dim", text);
	return [
		`${face("██████████")}${side("▓")}`,
		`${face("██")}      ${face("██")}${side("▓")}`,
		`${face("██")}      ${face("██")}${side("▓")}`,
		`${face("██████████")}${side("▓")}`,
		`${face("██")}  ${face("██")}${shadow("▓▓▓")}`,
		`${face("██")}    ${face("██")}${side("▓")}`,
		`${face("██")}      ${face("██")}${side("▓")}`,
	];
}

function padRight(text: string, width: number, ellipsis = ""): string {
	const clipped = truncateToWidth(text, Math.max(0, width), ellipsis);
	return clipped + " ".repeat(Math.max(0, width - visibleWidth(clipped)));
}

function compactCwd(cwd: string): string {
	const home = process.env.HOME;
	return home && cwd.startsWith(home) ? `~${cwd.slice(home.length)}` : cwd;
}

function applyHeader(pi: ExtensionAPI, ctx: ExtensionContext): void {
	if (ctx.mode !== "tui") return;

	ctx.ui.setHeader((_tui, theme) => ({
		invalidate() {},
		render(width: number): string[] {
			const config = loadConfig(ctx);
			if (width < 4) return [truncateToWidth(config.text, width, "")];

			const paint = (text: string) => theme.fg(config.color, text);
			const title = theme.bold(config.text || " ");
			const titleLines =
				config.text.trim().toUpperCase() === "R"
					? renderRLogo(theme)
					: [paint(title)];
			const version = config.showVersion ? `Pi v${VERSION}` : "";
			const modelText =
				config.showModel && ctx.model
					? `${ctx.model.provider}/${ctx.model.id}`
					: "";
			const thinkingText = config.showThinking
				? `${pi.getThinkingLevel()} thinking`
				: "";
			const cwdText = config.showCwd ? compactCwd(ctx.cwd) : "";
			const detailText = [modelText, thinkingText, cwdText]
				.filter(Boolean)
				.join("  ·  ");

			if (!config.border) {
				const lines = titleLines.map((line) =>
					alignText(line, width, config.align),
				);
				if (config.subtitle) {
					lines.push(
						theme.fg("muted", alignText(config.subtitle, width, config.align)),
					);
				}
				if (detailText && width >= 32) {
					lines.push(theme.fg("dim", alignText(detailText, width, "center")));
				}
				return lines;
			}

			const innerWidth = width - 2;
			const topLabel = version ? `─── ${version} ─────` : "";
			const topFill = Math.max(0, innerWidth - visibleWidth(topLabel));
			const top = `${paint("╭")}${paint(topLabel)}${paint("─".repeat(topFill))}${paint("╮")}`;
			const useSideBySide = config.sideBySide && innerWidth >= 50;

			if (useSideBySide) {
				const contentWidth = innerWidth - 3;
				const leftWidth = Math.floor(contentWidth / 2);
				const rightWidth = contentWidth - leftWidth;
				const leftLines = [
					...titleLines.map((line) => alignText(line, leftWidth, "center")),
					config.subtitle
						? theme.bold(alignText(config.subtitle, leftWidth, "center"))
						: "",
					theme.fg(
						"muted",
						alignText(
							[modelText, thinkingText].filter(Boolean).join(" · "),
							leftWidth,
							"center",
						),
					),
					theme.fg("dim", alignText(cwdText, leftWidth, "center")),
				];
				const divider = paint("─".repeat(Math.min(22, rightWidth)));
				const rightLines = [
					"",
					paint(theme.bold("Getting started")),
					theme.fg("muted", "Ask Pi to build it"),
					divider,
					paint(theme.bold("Commands")),
					theme.fg("muted", "/radiant-r-text R"),
					theme.fg("muted", "/radiant-r-reload"),
					theme.fg("muted", "/radiant-r-default"),
					"",
					"",
				];
				const rowCount = Math.max(leftLines.length, rightLines.length);
				const lines = [top];
				for (let index = 0; index < rowCount; index++) {
					const left = padRight(leftLines[index] ?? "", leftWidth);
					const right = padRight(rightLines[index] ?? "", rightWidth, "…");
					lines.push(
						`${paint("│")}${left} ${paint("│")} ${right}${paint("│")}`,
					);
				}
				lines.push(paint(`╰${"─".repeat(innerWidth)}╯`));
				return lines.map((line) => truncateToWidth(line, width, ""));
			}

			const boxed = (content: string, color: HeaderColor) =>
				`${paint("│")}${theme.fg(color, alignText(content, innerWidth, config.align))}${paint("│")}`;
			const lines = [
				top,
				...titleLines.map(
					(line) =>
						`${paint("│")}${alignText(line, innerWidth, config.align)}${paint("│")}`,
				),
			];
			if (config.subtitle) lines.push(boxed(config.subtitle, "muted"));
			if (detailText && width >= 32) lines.push(boxed(detailText, "dim"));
			lines.push(paint(`╰${"─".repeat(innerWidth)}╯`));
			return lines.map((line) => truncateToWidth(line, width, ""));
		},
	}));
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", (_event, ctx) => {
		applyHeader(pi, ctx);
	});

	pi.registerCommand("radiant-r-text", {
		description: "Set global header text; add --project for a project override",
		handler: async (args, ctx) => {
			const { scope, value } = parseScopedValue(args);
			if (!value) {
				ctx.ui.notify("Usage: /radiant-r-text [--project] <text>", "warning");
				return;
			}
			const config = { ...loadConfig(ctx), text: value };
			saveConfig(ctx, config, scope);
			applyHeader(pi, ctx);
			ctx.ui.notify(`Radiant R ${scope} header text set to: ${value}`, "info");
		},
	});

	pi.registerCommand("radiant-r-reload", {
		description: "Reload Radiant R header configuration",
		handler: async (_args, ctx) => {
			applyHeader(pi, ctx);
			ctx.ui.notify("Radiant R header reloaded", "info");
		},
	});

	pi.registerCommand("radiant-r-default", {
		description: "Restore Pi's built-in header for this session",
		handler: async (_args, ctx) => {
			ctx.ui.setHeader(undefined);
			ctx.ui.notify("Built-in Pi header restored", "info");
		},
	});

	pi.registerCommand("radiant-r-config", {
		description: "Show Radiant R configuration paths",
		handler: async (_args, ctx) => {
			const projectPath = projectConfigPath(ctx);
			const projectState = existsSync(projectPath) ? "present" : "not set";
			ctx.ui.notify(
				`Global: ${globalConfigPath()}\nProject: ${projectPath} (${projectState})`,
				"info",
			);
		},
	});
}

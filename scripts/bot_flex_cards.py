"""LINE Flex Message builders for Siwasup Co-Broker OS."""
import base64
import os
import re
from urllib.parse import quote as _url_quote, urlencode as _url_encode

_PUBLIC_BASE_URL = os.environ.get("PUBLIC_BASE_URL", "https://siwasup-cobroker-os.onrender.com").rstrip("/")


def _flex_safe_img_url(raw_url: str) -> str:
    """Route external bank image URLs (e.g. npa.krungthai.com) through our .jpg image proxy for reliable LINE Flex rendering."""
    u = str(raw_url or "").strip()
    if not u.startswith("https://"):
        return "https://assets.siwasup.com/fallback_property.jpg"
    if u.startswith(("https://assets.siwasup.com/", "https://siwasup-cobroker-os.onrender.com/")):
        return u
    b64 = base64.urlsafe_b64encode(u.encode("utf-8")).decode("ascii").rstrip("=")
    return f"{_PUBLIC_BASE_URL}/api/img-proxy/{b64}.jpg"


def _sanitize_client_title(raw_title: str) -> str:
    """Sanitize internal bank prefixes and NPA terms for client-facing cards."""
    t = str(raw_title or "").strip()
    t = re.sub(r'^(?:ทรัพย์\s*NPA\s*(?:KTB|TTB|SCB|KBANK|KKP|SAM|BBL|BAY|GSB|GHB|ALPHA|PAMCO|กสิกร|ไทยพาณิชย์|กรุงไทย|ทหารไทย|ทีทีบี|กรุงศรี|ออมสิน|อาคารสงเคราะห์|เกียรตินาคินภัทร|เกียรตินาคิน|บสส\.|ธนาคาร|ทรัพย์หลุดจำนอง)?\s*:\s*)', '', t, flags=re.IGNORECASE)
    t = re.sub(r'\b(?:KTB|TTB|SCB|KBANK|KKP|SAM|BBL|BAY|GSB|GHB|ALPHA|PAMCO)\b', '', t, flags=re.IGNORECASE)
    t = re.sub(r'(?:กสิกร|ไทยพาณิชย์|กรุงไทย|ทหารไทย|ทีทีบี|กรุงศรี|ออมสิน|อาคารสงเคราะห์|เกียรตินาคินภัทร|เกียรตินาคิน|บสส\.|ธนาคาร|ทรัพย์หลุดจำนอง)', '', t, flags=re.IGNORECASE)
    t = re.sub(r'\s{2,}', ' ', t).strip(' :-')
    return t or "ทรัพย์คัดสรรพิเศษ ศิวาทรัพย์"


def build_property_flex_bubble(prop, client_name="คุณลูกค้า", agent_ref="SW000", mask_fn=None, price_fn=None):
    """Build a single property Flex bubble with masked client-safe code."""
    pid = str(prop.get("id") or prop.get("code") or "")
    masked_pid = mask_fn(pid) if mask_fn else pid
    title = _sanitize_client_title(prop.get("title"))
    price = price_fn(prop.get("price")) if price_fn else str(prop.get("price") or "-")
    category = str(prop.get("category") or "อสังหาริมทรัพย์")
    location = str(prop.get("location") or "กรุงเทพมหานครและปริมณฑล")
    size_str = str(prop.get("size") or prop.get("usable_area") or "")

    img_url = _flex_safe_img_url(prop.get("main_image"))

    safe_pid_enc = _url_quote(str(masked_pid), safe="")
    safe_ref_enc = _url_quote(str(agent_ref or "SW000"), safe="")
    detail_url = f"https://assets.siwasup.com/catalog.html?id={safe_pid_enc}&property={safe_pid_enc}&ref={safe_ref_enc}&view=client&src=flex_carousel#prop-{safe_pid_enc}"

    return {
        "type": "bubble",
        "size": "kilo",
        "hero": {
            "type": "image",
            "url": img_url,
            "size": "full",
            "aspectRatio": "20:13",
            "aspectMode": "cover",
            "action": {"type": "uri", "uri": detail_url},
        },
        "body": {
            "type": "box",
            "layout": "vertical",
            "spacing": "sm",
            "paddingAll": "14px",
            "contents": [
                {
                    "type": "box",
                    "layout": "baseline",
                    "spacing": "xs",
                    "contents": [
                        {"type": "text", "text": f"รหัส {masked_pid}", "size": "xxs", "color": "#8C734B", "weight": "bold", "flex": 0},
                        {"type": "text", "text": category, "size": "xxs", "color": "#666666", "align": "end"},
                    ],
                },
                {"type": "text", "text": title[:60], "weight": "bold", "size": "sm", "wrap": True, "maxLines": 2, "color": "#1D1D1D"},
                {"type": "text", "text": price, "weight": "bold", "size": "md", "color": "#8B0000"},
                {
                    "type": "box",
                    "layout": "vertical",
                    "spacing": "xs",
                    "margin": "xs",
                    "contents": [
                        {"type": "text", "text": f"📍 {location}", "size": "xxs", "color": "#777777", "maxLines": 1, "wrap": True}
                    ] + ([{
                        "type": "text",
                        "text": f"📐 ขนาด: {size_str}",
                        "size": "xxs",
                        "color": "#777777",
                    }] if size_str else []),
                },
            ],
        },
        "footer": {
            "type": "box",
            "layout": "vertical",
            "spacing": "xs",
            "paddingAll": "12px",
            "paddingTop": "0px",
            "contents": [
                {
                    "type": "button",
                    "style": "primary",
                    "color": "#1D1D1D",
                    "height": "sm",
                    "action": {"type": "uri", "label": "ดูรูปจริง & สเปกเต็ม", "uri": detail_url},
                }
            ],
        },
    }


def build_property_flex_carousel(
    props,
    client_name="คุณลูกค้า",
    agent_ref="SW000",
    view_all_url="",
    mask_fn=None,
    price_fn=None,
    shortlink_fn=None,
    is_agent=False,
    include_tools_card=True,
    all_props=None,
    more_buttons=None,
):
    """Build property Flex Carousel with framed minimal AGENT TOOLS card at the end (or clean Client card for visitors)."""
    max_items = 10 if (include_tools_card and view_all_url) else 12
    bubbles = [
        build_property_flex_bubble(p, client_name, agent_ref, mask_fn=mask_fn, price_fn=price_fn)
        for p in props[:max_items] if p
    ]
    if not bubbles:
        return None
    if include_tools_card and view_all_url and len(bubbles) < 12:
        more_row_contents = []
        if more_buttons:
            btn_widgets = []
            for act in more_buttons[:3]:
                raw_lbl = str(act.get("label") or "")
                # Compact label for horizontal 3-button row (e.g. "ดูเพิ่ม 5 หลัง" -> "+5")
                short_lbl = raw_lbl.replace("ดูเพิ่ม ", "+").replace(" หลัง", "") if len(more_buttons) > 1 and "ดูเพิ่ม " in raw_lbl else raw_lbl[:20]
                btn_widgets.append({
                    "type": "button",
                    "style": "secondary",
                    "height": "sm",
                    "flex": 1,
                    "action": {
                        "type": "postback",
                        "label": short_lbl[:20],
                        "data": act.get("data", ""),
                        "displayText": act.get("displayText", raw_lbl),
                    },
                })
            if btn_widgets:
                hdr_lbl = "ดูเพิ่มในแชต (หลัง):" if len(btn_widgets) > 1 else "ดูเพิ่มในแชต:"
                more_row_contents = [
                    {"type": "text", "text": hdr_lbl, "size": "xxs", "weight": "bold", "color": "#475569", "margin": "sm"},
                    {"type": "box", "layout": "horizontal", "spacing": "xs", "contents": btn_widgets},
                ]
        if is_agent:
            curated_source = all_props if all_props is not None else props[:max_items]
            curated_ids = ",".join(
                (mask_fn(str(p.get("id") or p.get("code") or "")) if mask_fn else str(p.get("id") or p.get("code") or ""))
                for p in curated_source if p and (p.get("id") or p.get("code"))
            )
            curated_client_url = (
                "https://assets.siwasup.com/catalog.html?" + _url_encode({
                    "view": "client",
                    "ref": agent_ref or "SW000",
                    "ids": curated_ids,
                })
                if curated_ids else view_all_url
            )
            short_share_url = shortlink_fn(curated_client_url, agent_ref=agent_ref) if shortlink_fn else curated_client_url
            short_code = short_share_url.rsplit("/g/", 1)[-1] if "/g/" in short_share_url else ""
            share_text = f"คัดสรรทรัพย์น่าสนใจไว้ให้เลือกชมแล้วครับ 👇\n{short_share_url}"
            share_uri = f"https://line.me/R/share?text={_url_quote(share_text, safe='')}"
            if len(share_uri) > 950:
                safe_ref = _url_quote(str(agent_ref or "SW000"), safe="")
                fallback_url = view_all_url or f"https://assets.siwasup.com/catalog.html?view=client&ref={safe_ref}"
                share_text = f"คัดสรรทรัพย์น่าสนใจไว้ให้เลือกชมแล้วครับ 👇\n{fallback_url}"
                share_uri = f"https://line.me/R/share?text={_url_quote(share_text, safe='')}"
                if len(share_uri) > 950:
                    fallback_url = f"https://assets.siwasup.com/catalog.html?view=client&ref={safe_ref}"
                    share_text = f"คัดสรรทรัพย์น่าสนใจไว้ให้เลือกชมแล้วครับ 👇\n{fallback_url}"
                    share_uri = f"https://line.me/R/share?text={_url_quote(share_text, safe='')}"
            copy_action = (
                {"type": "postback", "label": "รับลิงก์ในแชต ❐", "data": f"copy_shortlink:{short_code}"}
                if short_code
                else {"type": "message", "label": "รับลิงก์ในแชต ❐", "text": "ขอลิงก์"}
            )
            bubbles.append({
                "type": "bubble",
                "size": "kilo",
                "header": {
                    "type": "box",
                    "layout": "vertical",
                    "backgroundColor": "#18181B",
                    "paddingAll": "14px",
                    "contents": [
                        {"type": "text", "text": "AGENT TOOLS", "weight": "bold", "size": "xs", "color": "#D4AF37"},
                        {"type": "text", "text": f"เครื่องมือตัวแทน • รหัส {agent_ref}", "size": "sm", "weight": "bold", "color": "#FFFFFF", "margin": "xs"},
                    ],
                },
                "body": {
                    "type": "box",
                    "layout": "vertical",
                    "backgroundColor": "#F8FAFC",
                    "paddingAll": "14px",
                    "spacing": "sm",
                    "contents": [
                        {
                            "type": "box",
                            "layout": "vertical",
                            "backgroundColor": "#FFFFFF",
                            "borderColor": "#CBD5E1",
                            "borderWidth": "1px",
                            "cornerRadius": "10px",
                            "paddingAll": "12px",
                            "spacing": "sm",
                            "contents": [
                                {"type": "text", "text": "จัดการลิงก์และส่งต่อลูกค้า", "weight": "bold", "size": "sm", "color": "#0F172A"},
                                {"type": "text", "text": "เลือกเปิดดูเอง ส่งต่อให้ลูกค้าใน LINE หรือขอลิงก์ไปคัดลอกโพสต์ได้เลยครับ", "size": "xs", "color": "#475569", "wrap": True},
                                {"type": "separator", "color": "#E2E8F0", "margin": "sm"},
                                {"type": "button", "style": "primary", "color": "#990000", "height": "sm", "margin": "sm", "action": {"type": "uri", "label": "เปิดดูทั้งหมด ↗", "uri": view_all_url}},
                                *more_row_contents,
                                {"type": "button", "style": "primary", "color": "#B45309", "height": "sm", "action": {"type": "uri", "label": "ส่งต่อให้ลูกค้า →", "uri": share_uri}},
                                {"type": "button", "style": "secondary", "height": "sm", "action": copy_action},
                            ],
                        }
                    ],
                },
            })
        else:
            # Customer / Prospect view: Clean explore card without agent tools
            bubbles.append({
                "type": "bubble",
                "size": "kilo",
                "header": {
                    "type": "box",
                    "layout": "vertical",
                    "backgroundColor": "#FAF7F2",
                    "paddingAll": "14px",
                    "contents": [
                        {"type": "text", "text": "SIWASUP ASSET", "weight": "bold", "size": "xs", "color": "#8C734B"},
                        {"type": "text", "text": "เลือกชมบ้านเพิ่มเติม", "size": "sm", "weight": "bold", "color": "#2C2218", "margin": "xs"},
                    ],
                },
                "body": {
                    "type": "box",
                    "layout": "vertical",
                    "backgroundColor": "#FFFFFF",
                    "paddingAll": "14px",
                    "spacing": "sm",
                    "contents": [
                        {
                            "type": "box",
                            "layout": "vertical",
                            "backgroundColor": "#FFFDF9",
                            "borderColor": "#E6DFD3",
                            "borderWidth": "1px",
                            "cornerRadius": "10px",
                            "paddingAll": "12px",
                            "spacing": "sm",
                            "contents": [
                                {"type": "text", "text": "ดูรายการทรัพย์ในทำเลนี้", "weight": "bold", "size": "sm", "color": "#2C2218"},
                                {"type": "text", "text": "กดเพื่อเปิดดูแคตตาล็อกบ้านและที่ดินในโซนนี้เพิ่มเติมได้ทันทีครับ", "size": "xs", "color": "#6B5E4F", "wrap": True},
                                {"type": "separator", "color": "#E6DFD3", "margin": "sm"},
                                {"type": "button", "style": "primary", "color": "#990000", "height": "sm", "margin": "sm", "action": {"type": "uri", "label": "เปิดดูทั้งหมด ↗", "uri": view_all_url}},
                                *more_row_contents,
                            ],
                        }
                    ],
                },
            })
    return {
        "type": "flex",
        "altText": f"🏠 คัดสรรทรัพย์พิเศษ {len(props[:max_items])} หลัง สำหรับ {client_name} (ศิวาทรัพย์ Co-Broker)",
        "contents": {"type": "carousel", "contents": bubbles},
    }


def build_property_flex_carousels(
    props,
    client_name="คุณลูกค้า",
    agent_ref="SW000",
    view_all_url="",
    mask_fn=None,
    price_fn=None,
    shortlink_fn=None,
    is_agent=False,
    more_buttons=None,
    all_props=None,
):
    """Build 1 or 2 Flex Carousels (up to 20 property cards total + AGENT TOOLS/view-all card at the end)."""
    clean_props = [p for p in (props or []) if p][:20]
    if not clean_props:
        return []
    full_curated = [p for p in (all_props or []) if p] if all_props is not None else None
    if len(clean_props) <= 10:
        c = build_property_flex_carousel(
            clean_props,
            client_name=client_name,
            agent_ref=agent_ref,
            view_all_url=view_all_url,
            mask_fn=mask_fn,
            price_fn=price_fn,
            shortlink_fn=shortlink_fn,
            is_agent=is_agent,
            include_tools_card=True,
            all_props=full_curated,
            more_buttons=more_buttons,
        )
        return [c] if c else []
    c1 = build_property_flex_carousel(
        clean_props[:10],
        client_name=client_name,
        agent_ref=agent_ref,
        view_all_url="",
        mask_fn=mask_fn,
        price_fn=price_fn,
        shortlink_fn=shortlink_fn,
        is_agent=is_agent,
        include_tools_card=False,
    )
    c2 = build_property_flex_carousel(
        clean_props[10:20],
        client_name=client_name,
        agent_ref=agent_ref,
        view_all_url=view_all_url,
        mask_fn=mask_fn,
        price_fn=price_fn,
        shortlink_fn=shortlink_fn,
        is_agent=is_agent,
        include_tools_card=True,
        all_props=full_curated if full_curated is not None else clean_props,
        more_buttons=more_buttons,
    )
    return [c for c in (c1, c2) if c]


def build_property_gallery_flex_carousel(prop, agent_ref="SW000", mask_fn=None):
    """Build a photo-gallery Flex Carousel for a single property."""
    if not prop:
        return None
    pid = str(prop.get("id") or prop.get("code") or "")
    masked_pid = mask_fn(pid) if mask_fn else pid
    safe_pid_enc = _url_quote(str(masked_pid), safe="")
    safe_ref_enc = _url_quote(str(agent_ref or "SW000"), safe="")
    detail_url = f"https://assets.siwasup.com/catalog.html?id={safe_pid_enc}&property={safe_pid_enc}&ref={safe_ref_enc}&view=client&src=gallery_carousel#prop-{safe_pid_enc}"
    title = _sanitize_client_title(prop.get("title") or f"ทรัพย์รหัส {masked_pid}")[:60]

    raw_imgs = []
    if prop.get("main_image"):
        raw_imgs.append(str(prop.get("main_image")).strip())
    for g in (prop.get("gallery") or []):
        if g:
            raw_imgs.append(str(g).strip())

    _junk_img_kws = ("social-ig", "social-tiktok", "social-youtube", "social-fb", "social-line", "images/editor/social", "favicon")
    imgs = []
    seen = set()
    for u in raw_imgs:
        u_low = u.lower()
        if u.startswith("https://") and u not in seen and not any(jk in u_low for jk in _junk_img_kws):
            seen.add(u)
            imgs.append(u)

    if not imgs:
        return None

    total = len(imgs)
    show_imgs = imgs[:9] if total > 9 else imgs[:10]
    bubbles = []
    for idx, raw_img_u in enumerate(show_imgs, 1):
        img_url = _flex_safe_img_url(raw_img_u)
        bubbles.append({
            "type": "bubble",
            "size": "kilo",
            "hero": {
                "type": "image",
                "url": img_url,
                "size": "full",
                "aspectRatio": "4:3",
                "aspectMode": "cover",
                "action": {"type": "uri", "uri": img_url},
            },
            "body": {
                "type": "box",
                "layout": "vertical",
                "spacing": "xs",
                "paddingAll": "10px",
                "contents": [
                    {"type": "text", "text": f"📸 รูปที่ {idx}/{total}", "size": "xs", "weight": "bold", "color": "#111111"},
                    {"type": "text", "text": title, "size": "xxs", "color": "#666666", "wrap": True, "maxLines": 1},
                ],
            },
        })

    if total > 9 or len(bubbles) < 10:
        cta_heading = "🏠 ดูสเปกเต็มและแผนที่" if total == 1 else f"🖼️ มีรูปทั้งหมด {total} รูป"
        cta_btn_label = "ดูรายละเอียดบน Catalog" if total == 1 else "ดูรูปทั้งหมดบน Catalog"
        bubbles.append({
            "type": "bubble",
            "size": "kilo",
            "body": {
                "type": "box",
                "layout": "vertical",
                "justifyContent": "center",
                "alignItems": "center",
                "spacing": "md",
                "paddingAll": "20px",
                "contents": [
                    {"type": "text", "text": cta_heading, "weight": "bold", "size": "md", "color": "#111111", "align": "center"},
                    {"type": "text", "text": "กดเปิดดูรูปความละเอียดสูง แผนที่ และรายละเอียดครบถ้วนบน Catalog", "size": "xs", "color": "#666666", "wrap": True, "align": "center"},
                    {"type": "button", "style": "primary", "color": "#990000", "action": {"type": "uri", "label": cta_btn_label, "uri": detail_url}},
                ],
            },
        })

    return {
        "type": "flex",
        "altText": f"📸 รูปภาพทรัพย์ {title} ({total} รูป)",
        "contents": {"type": "carousel", "contents": bubbles[:10]},
    }

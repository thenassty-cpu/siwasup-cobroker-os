"""LINE Flex Message builders for Siwasup Co-Broker OS."""
from urllib.parse import quote as _url_quote, urlencode as _url_encode


def build_property_flex_bubble(prop, client_name="คุณลูกค้า", agent_ref="SW000", mask_fn=None, price_fn=None):
    """Build a single property Flex bubble with masked client-safe code."""
    pid = str(prop.get("id") or prop.get("code") or "")
    masked_pid = mask_fn(pid) if mask_fn else pid
    title = str(prop.get("title") or "ทรัพย์คัดสรรพิเศษ ศิวาทรัพย์")
    price = price_fn(prop.get("price")) if price_fn else str(prop.get("price") or "-")
    category = str(prop.get("category") or "อสังหาริมทรัพย์")
    location = str(prop.get("location") or "กรุงเทพมหานครและปริมณฑล")
    size_str = str(prop.get("size") or prop.get("usable_area") or "")

    img_url = prop.get("main_image") or "https://assets.siwasup.com/fallback_property.jpg"
    if not img_url.startswith("http"):
        img_url = "https://assets.siwasup.com/fallback_property.jpg"

    detail_url = f"https://assets.siwasup.com/catalog.html?id={masked_pid}&property={masked_pid}&ref={agent_ref}&view=client&src=flex_carousel#prop-{masked_pid}"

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
                {"type": "text", "text": title, "weight": "bold", "size": "sm", "wrap": True, "maxLines": 2, "color": "#1D1D1D"},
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
):
    """Build property Flex Carousel with framed minimal AGENT TOOLS card at the end."""
    max_items = 9 if view_all_url else 10
    bubbles = [
        build_property_flex_bubble(p, client_name, agent_ref, mask_fn=mask_fn, price_fn=price_fn)
        for p in props[:max_items] if p
    ]
    if not bubbles:
        return None
    if view_all_url and len(bubbles) < 10:
        curated_ids = ",".join(
            (mask_fn(str(p.get("id") or p.get("code") or "")) if mask_fn else str(p.get("id") or p.get("code") or ""))
            for p in props[:max_items] if p and (p.get("id") or p.get("code"))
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
                            {"type": "button", "style": "primary", "color": "#B45309", "height": "sm", "action": {"type": "uri", "label": "ส่งต่อให้ลูกค้า →", "uri": share_uri}},
                            {"type": "button", "style": "secondary", "height": "sm", "action": copy_action},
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


def build_property_gallery_flex_carousel(prop, agent_ref="SW000", mask_fn=None):
    """Build a photo-gallery Flex Carousel for a single property."""
    if not prop:
        return None
    pid = str(prop.get("id") or prop.get("code") or "")
    masked_pid = mask_fn(pid) if mask_fn else pid
    detail_url = f"https://assets.siwasup.com/catalog.html?id={masked_pid}&property={masked_pid}&ref={agent_ref}&view=client&src=gallery_carousel#prop-{masked_pid}"
    title = str(prop.get("title") or f"ทรัพย์รหัส {masked_pid}")[:60]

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
    for idx, img_url in enumerate(show_imgs, 1):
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

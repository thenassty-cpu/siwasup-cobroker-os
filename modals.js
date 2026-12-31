// ==============================================================================
// 🏢 SIWASUP CO-BROKER OS - MODAL & OVERLAY COMPONENTS
// Module: modals.js
// Extracted to optimize token usage and separate UI templates from business logic.
// All modals use .modal-backdrop, .modal-card, and .capsule-glass-20 global CSS utilities.
// ==============================================================================

(function() {
  const modalHTML = `
    <!-- Booking Modal -->
    <div id="booking-modal" class="hidden modal-backdrop">
      <div class="modal-card space-y-4">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <h3 class="font-bold text-base text-gray-800 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5"><i data-lucide="file-text" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>แจ้งหลักฐานการจอง (วางมัดจำ)</span>
          </h3>
          <button 
            type="button" 
            onclick="closeBookingModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div id="booking-property-info" class="bg-gray-50 p-2.5 rounded-lg text-xs space-y-1"></div>
        <form onsubmit="handleBookingSubmit(event)" class="space-y-3 text-xs">
          <div>
            <label class="block font-medium mb-1">ชื่อเอเจนต์ผู้พาจอง <span class="text-red-500">*</span></label>
            <input type="text" required placeholder="เช่น คุณกานต์ หรือ บัวไหล" class="w-full border rounded-lg p-2 focus:ring-2 focus:ring-red-500 outline-none">
          </div>
          <div>
            <label class="block font-medium mb-1">เบอร์โทรเอเจนต์ <span class="text-red-500">*</span></label>
            <input type="tel" required placeholder="08x-xxx-xxxx" class="w-full border rounded-lg p-2 focus:ring-2 focus:ring-red-500 outline-none">
          </div>
          <div>
            <label class="block font-medium mb-1">ชื่อลูกค้าผู้จอง <span class="text-red-500">*</span></label>
            <input type="text" required placeholder="เช่น คุณสมชาย (นัดทำสัญญา 15 ต.ค.)" class="w-full border rounded-lg p-2 focus:ring-2 focus:ring-red-500 outline-none">
          </div>
          <div>
            <label class="block font-medium mb-1">แนบสลิปเงินมัดจำ (เข้าบัญชีเจี๊ยบ) <span class="text-red-500">*</span></label>
            <input type="file" accept="image/*" class="w-full border rounded-lg p-2 bg-gray-50">
            <p class="text-[10px] text-gray-400 mt-0.5">ยอดมัดจำขั้นต่ำ 10,000 บาท</p>
          </div>
          <button type="submit" class="w-full bg-[#8B0000] hover:bg-[#6B0000] text-white font-bold py-2.5 rounded-lg text-sm shadow-xs flex items-center justify-center gap-1.5">
            <span class="icon-circle w-4 h-4"><i data-lucide="check" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>ยืนยันส่งข้อมูลให้แอดมิน (เจี๊ยบ/บัว) ตรวจสอบ</span>
          </button>
        </form>
      </div>
    </div>

    <!-- Smart Share Center Modal (Omni-Channel Share) -->
    <div id="share-modal" class="hidden modal-backdrop !items-center px-3 py-4 sm:p-6 z-[10050]" onclick="if(event.target === this) closeShareModal()">
      <div id="share-modal-card" class="modal-card no-scrollbar w-full max-w-md max-h-[90vh] overflow-y-auto transition-all duration-300 p-4 sm:p-5 my-auto">
        <div class="sticky top-0 z-10 flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5 mb-2.5">
          <h3 class="font-bold text-sm sm:text-base text-gray-800 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5 bg-amber-50 text-amber-700 border border-amber-200"><i data-lucide="share-2" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>Smart Share Center</span>
            <span class="text-[10px] text-amber-800 font-normal hidden sm:inline">(เลือกลิงก์โปรโมท)</span>
          </h3>
          <button 
            type="button" 
            onclick="closeShareModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        
        <!-- Adaptive Layout: Side-by-Side on Desktop/Tablet if QR open -->
        <div class="flex flex-col md:flex-row items-stretch">
          
          <!-- Left Column: Smart Defaults + Icon-First Channel Selector -->
          <div class="w-full md:w-[380px] md:shrink-0 space-y-3 text-xs">

            <!-- 1. Prominent Borderless 2-Column Property & Agent Header -->
            <div class="pb-3 border-b border-slate-100 space-y-3">
              <div id="share-prop-info" class="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"></div>
              <div class="grid grid-cols-2 gap-3 pt-1">
                <div class="min-w-0">
                  <div class="text-[11px] font-semibold text-slate-400">รหัสทรัพย์</div>
                  <div id="share-modal-id-span" class="text-base font-extrabold font-mono text-slate-900 tracking-tight truncate">-</div>
                </div>
                <div class="min-w-0 text-right">
                  <div id="share-agent-code-label" class="text-[11px] font-semibold font-mono text-slate-400">SW000</div>
                  <div id="agent-tier-badge" class="text-base font-extrabold text-slate-900 truncate">ศิวาทรัพย์</div>
                </div>
              </div>
            </div>

            <!-- 2. Icon-First Channel Selector (4 Icons) -->
            <div class="space-y-2">
              <div class="text-[11px] font-bold text-slate-600">1. เลือกช่องทางแชร์:</div>
              <div class="grid grid-cols-4 gap-2">
                <button type="button" data-share-ch="line" onclick="selectShareChannel('line')" class="share-ch-btn flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl border-2 border-emerald-500 bg-emerald-50 text-emerald-800 font-bold cursor-pointer transition active:scale-95">
                  <span class="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center font-extrabold text-xs">L</span>
                  <span class="text-[11px]">LINE</span>
                </button>
                <button type="button" data-share-ch="facebook" onclick="selectShareChannel('facebook')" class="share-ch-btn flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer transition active:scale-95">
                  <span class="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-extrabold text-xs">f</span>
                  <span class="text-[11px]">Facebook</span>
                </button>
                <button type="button" data-share-ch="tiktok" onclick="selectShareChannel('tiktok')" class="share-ch-btn flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer transition active:scale-95">
                  <span class="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center font-extrabold text-xs">♪</span>
                  <span class="text-[11px]">TikTok</span>
                </button>
                <button type="button" data-share-ch="qr" onclick="selectShareChannel('qr')" class="share-ch-btn flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-2xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer transition active:scale-95">
                  <span class="w-7 h-7 rounded-full bg-amber-600 text-white flex items-center justify-center"><i data-lucide="qr-code" class="w-3.5 h-3.5"></i></span>
                  <span class="text-[11px]">QR Code</span>
                </button>
              </div>
            </div>

            <!-- 3. Dynamic Action Panel for Selected Channel -->
            <div id="share-channel-actions" class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="text-[11px] font-bold text-slate-600">2. กดแชร์หรือก๊อปข้อความ:</div>
              <div id="share-channel-btns" class="grid grid-cols-2 gap-2">
                <button type="button" onclick="shareDirectToLine()" class="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition">ส่งเข้า LINE ทันที</button>
                <button type="button" onclick="copyLineCaption()" class="py-2.5 px-3 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs cursor-pointer active:scale-95 transition">ก๊อปแคปชั่น LINE</button>
              </div>
            </div>

            <!-- 4. Quick Native Share & Copy Link -->
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="shareViaSystemNative()" class="py-2 px-3 rounded-xl bg-[#990000] hover:bg-[#7A0000] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition">
                <i data-lucide="share-2" class="w-3.5 h-3.5"></i>
                <span>แชร์ผ่านแอป</span>
              </button>
              <button type="button" onclick="copyChannelLink('web')" class="py-2 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>คัดลอกลิงก์</span>
              </button>
            </div>

            <!-- 5. Collapsed Advanced Options (Client Tag & Agent Override) -->
            <details class="rounded-xl border border-slate-200 bg-white">
              <summary class="px-3 py-2 text-[11px] font-bold text-slate-600 cursor-pointer select-none flex items-center justify-between">
                <span>ตัวเลือกเพิ่มเติม (แท็กลูกค้า / เปลี่ยนรหัส)</span>
                <span id="share-track-badge" class="text-[10px] font-medium text-slate-400">ค่าเริ่มต้น</span>
              </summary>
              <div class="px-3 pb-3 pt-1 space-y-2 border-t border-slate-100">
                <div class="grid grid-cols-2 gap-1.5">
                  <input type="text" id="share-client-name" maxlength="25" placeholder="ชื่อลูกค้า (เช่น คุณเอ)" oninput="scheduleShareTrackTag()" onblur="scheduleShareTrackTag(true)" class="w-full border border-slate-200 rounded-lg py-1.5 px-2 text-[11px] font-medium outline-none focus:border-[#990000]">
                  <input type="text" id="share-client-note" maxlength="60" placeholder="โน้ตส่วนตัว" oninput="scheduleShareTrackTag()" onblur="scheduleShareTrackTag(true)" class="w-full border border-slate-200 rounded-lg py-1.5 px-2 text-[11px] outline-none focus:border-[#990000]">
                </div>
                <div id="share-agent-override-wrap" class="relative">
                  <input type="text" id="agent-ref-input" value="SW000" placeholder="เปลี่ยนรหัสตัวแทน (SW/SA)..." oninput="handleAgentAutocomplete(this.value)" onfocus="handleAgentAutocomplete(this.value)" autocomplete="off" class="w-full border border-slate-200 rounded-lg py-1.5 pl-3 pr-7 text-[11px] font-semibold outline-none focus:border-[#990000] bg-slate-50">
                  <button type="button" onclick="clearAgentInput()" class="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600 text-xs font-bold">&times;</button>
                  <div id="agent-autocomplete-dropdown" class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-40 overflow-y-auto no-scrollbar py-1"></div>
                </div>
              </div>
            </details>

          </div>

          <!-- Right Column: Desktop/Tablet Side QR Panel (Smooth Sliding Drawer) -->
          <div id="desktop-qr-panel" class="hidden md:flex flex-col transition-all duration-300 ease-out overflow-hidden max-w-0 opacity-0 pointer-events-none self-stretch">
            <div class="w-56 shrink-0 h-full flex flex-col items-center justify-between p-3 bg-gradient-to-b from-amber-50/70 to-slate-50 border border-amber-200/80 rounded-xl text-center ml-3">
              <div class="w-full">
                <div class="text-[11px] font-bold text-gray-800 mb-1.5 flex items-center justify-center gap-1">
                  <i data-lucide="qr-code" class="w-3 h-3 text-amber-600"></i>
                  <span>QR ป้ายหน้าบ้าน</span>
                </div>
                <div class="bg-white p-2 rounded-lg border border-gray-200 shadow-xs mb-1.5 inline-block">
                  <img id="qr-image-desktop" src="" alt="QR Code" class="w-32 h-32 object-contain">
                </div>
                <div>
                  <span class="inline-block text-[9px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-medium border border-emerald-200">
                    ✓ ล็อกสิทธิ์ 15 วัน
                  </span>
                </div>
              </div>
              <div class="w-full space-y-1.5 mt-2">
                <button onclick="downloadQrImage()" class="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-1.5 px-2 rounded text-[10px] shadow-2xs flex items-center justify-center gap-1 transition-all active:scale-95">
                  <i data-lucide="download" class="w-2.5 h-2.5"></i>
                  <span>บันทึกรูป QR</span>
                </button>
                <button onclick="copyChannelLink('qr_sign')" class="w-full bg-white hover:bg-slate-100 text-gray-700 border border-gray-300 font-medium py-1.5 px-2 rounded text-[10px] shadow-2xs flex items-center justify-center gap-1 transition-all active:scale-95">
                  <i data-lucide="copy" class="w-2.5 h-2.5"></i>
                  <span>คัดลอกลิงก์ QR</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Mobile Dedicated QR Code Sub-Modal (Popup ซ้อนขึ้นมาแบบคลีน ไม่มี Scrollbar) -->
    <div id="mobile-qr-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6 z-[10060]" onclick="if(event.target === this) closeMobileQrModal()">
      <div class="modal-card-sm no-scrollbar space-y-3 text-center bg-white border border-amber-200 shadow-2xl p-4 rounded-2xl max-w-[320px] mx-auto animate-fadeIn">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <div class="font-bold text-xs text-gray-800 flex items-center gap-1.5 text-left">
            <span class="icon-circle w-5 h-5 bg-amber-50 text-amber-700 border border-amber-200">
              <i data-lucide="qr-code" class="w-3 h-3 stroke-[1.5]"></i>
            </span>
            <span>QR Code สำหรับสแกน</span>
          </div>
          <button 
            type="button" 
            onclick="closeMobileQrModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div id="mobile-qr-prop-info" class="text-left bg-slate-50 border border-slate-200 p-2 rounded-lg text-[11px] space-y-0.5"></div>

        <div class="bg-amber-50/60 p-3 rounded-xl border border-amber-200/70 inline-block shadow-inner my-1">
          <img id="qr-image-mobile" src="" alt="QR Code" class="w-44 h-44 object-contain bg-white p-2 rounded-lg border border-gray-200 shadow-sm mx-auto">
        </div>

        <div>
          <span class="inline-block text-[10px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-medium border border-emerald-200">
            ✓ เมื่อลูกค้าสแกนแล้วระบบล็อกสิทธิ์เอเจ้นท์ 15 วัน
          </span>
          <p class="text-[10px] text-gray-400 mt-1">แตะค้างที่รูปเพื่อบันทึก หรือกดปุ่มด้านล่าง</p>
        </div>

        <div class="grid grid-cols-2 gap-2 pt-1">
          <button onclick="downloadQrImage()" class="bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-2 px-2 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1 active:scale-95 transition-all">
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
            <span>บันทึกรูป QR</span>
          </button>
          <button onclick="copyChannelLink('qr_sign')" class="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2 px-2 rounded-xl text-xs border border-slate-200 shadow-xs flex items-center justify-center gap-1 active:scale-95 transition-all">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            <span>คัดลอกลิงก์</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Client Call Discount Modal (Click to Call) -->
    <div id="call-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card-sm space-y-3 text-center">
        <div class="icon-circle w-12 h-12 bg-amber-900/60 text-[#C2A460] mx-auto">
          <i data-lucide="gift" class="w-6 h-6 stroke-[1.5]"></i>
        </div>
        <h3 class="font-bold text-base text-gray-900">รับสิทธิพิเศษสำหรับคุณ!</h3>
        <p class="text-xs text-gray-600">
          แจ้งรหัสอ้างอิงนี้กับเจ้าหน้าที่ฝ่ายขาย เพื่อรับ <strong class="text-[#990000]">สิทธิ์ฟรีค่าโอนกรรมสิทธิ์ / ส่วนลดพิเศษ</strong>
        </p>
        <div class="bg-amber-50 border-2 border-dashed border-amber-300 rounded-xl p-2.5 text-center">
          <span class="text-[11px] text-amber-800">รหัสส่วนลดของคุณ:</span>
          <div id="call-discount-code" class="text-xl font-extrabold text-amber-900 tracking-wider">SS-09</div>
        </div>
        <div class="pt-2 flex gap-2">
          <a id="btn-actual-call" href="tel:0944629796" onclick="logCallLead()" class="flex-1 bg-siwasup-gold hover:opacity-95 text-gray-950 font-bold py-2.5 rounded-xl text-xs shadow-xs text-center flex items-center justify-center gap-1.5">
            <span class="icon-circle w-4 h-4"><i data-lucide="phone" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>โทรติดต่อเจ้าหน้าที่ทันที</span>
          </a>
          <button onclick="closeCallModal()" class="px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl text-xs border border-gray-200">
            ปิด
          </button>
        </div>
      </div>
    </div>

    <!-- Client Inquiry Modal (Appointment / Callback) -->
    <div id="inquiry-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card-sm space-y-3">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <h3 class="font-bold text-sm text-gray-900 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5"><i data-lucide="calendar" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>ขอนัดหมายเข้าชมห้องจริง / ปรึกษาสินเชื่อ</span>
          </h3>
          <button 
            type="button" 
            onclick="closeInquiryModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div id="inquiry-prop-info" class="bg-gray-50 p-2 rounded-lg text-xs font-medium text-gray-700"></div>
        <form onsubmit="handleInquirySubmit(event)" class="space-y-2.5 text-xs">
          <div>
            <label class="block font-medium mb-1">ชื่อของคุณ <span class="text-red-500">*</span></label>
            <input type="text" id="inquiry-name" required placeholder="เช่น คุณวิชัย" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
          </div>
          <div>
            <label class="block font-medium mb-1">เบอร์โทรศัพท์ติดต่อสะดวก <span class="text-red-500">*</span></label>
            <input type="tel" id="inquiry-phone" required placeholder="08x-xxx-xxxx" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
          </div>
          <div>
            <label class="block font-medium mb-1">วันที่สะดวกเข้าชม (โดยประมาณ)</label>
            <input type="text" id="inquiry-date" placeholder="เช่น เสาร์นี้ ช่วงบ่าย" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
          </div>
          <div>
            <label class="block font-medium mb-1">รายละเอียดเพิ่มเติม / พิกัด / โน้ต (ถ้ามี)</label>
            <input type="text" id="consign-note" placeholder="เช่น 3 นอน 2 น้ำ รีโนเวทใหม่ หรือลิงก์ Google Maps" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
          </div>

          <button type="submit" id="consign-submit-btn" class="w-full bg-[#C2A460] hover:bg-[#A98B45] text-neutral-900 font-bold py-2.5 rounded-xl shadow-xs text-xs mt-2 flex items-center justify-center gap-1.5 active:scale-95 transition-all">
            <span class="icon-circle w-4 h-4"><i data-lucide="send" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>ยืนยันส่งข้อมูลนัดหมาย</span>
          </button>
        </form>
      </div>
    </div>

    <!-- Admin Notification Toast (Simulate 1-Click Approval) -->
    <div id="admin-toast" class="hidden fixed top-4 inset-x-4 max-w-sm mx-auto z-50 bg-gray-900 text-white p-3 rounded-xl shadow-2xl border border-gray-700 text-xs space-y-2 border-l-4 border-amber-400">
      <div class="flex items-center justify-between font-bold text-amber-300">
        <span class="flex items-center gap-1.5">
          <span class="icon-circle w-4 h-4"><i data-lucide="bell" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
          <span>แจ้งเตือนแอดมิน (เจี๊ยบ/บัว)</span>
        </span>
        <span class="text-[10px] text-gray-400">เมื่อสักครู่</span>
      </div>
      <p id="admin-toast-body" class="text-gray-200 text-[11px]"></p>
      <div class="flex gap-2 pt-1">
        <button onclick="adminApproveBooking()" class="flex-1 bg-[#C2A460] hover:bg-[#c49f2b] text-gray-950 font-bold py-1.5 rounded text-center shadow-xs flex items-center justify-center gap-1.5">
          <span class="icon-circle w-4 h-4"><i data-lucide="check" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
          <span>กดอนุมัติการจอง (1-Click)</span>
        </button>
        <button onclick="document.getElementById('admin-toast').classList.add('hidden')" class="px-3 bg-gray-800 text-gray-300 rounded border border-gray-700">
          ปิด
        </button>
      </div>
    </div>

    <!-- 🏷️ Public Consignment / Trainee Challenge Modal (ฝากขายทรัพย์ฟรี) -->
    <div id="consign-modal" class="hidden modal-backdrop">
      <div class="modal-card space-y-3.5">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <div>
            <h3 class="font-bold text-sm text-gray-900 flex items-center gap-1.5" id="consign-modal-title">
              <span class="icon-circle w-5 h-5"><i data-lucide="building" class="w-3 h-3 stroke-[1.5]"></i></span>
              <span>ฝากขายบ้าน/คอนโด/ที่ดิน กับศิวาทรัพย์</span>
            </h3>
            <p class="text-[10px] text-emerald-600 font-semibold" id="consign-modal-sub">
              ฟรี! ไม่มีค่าแรกเข้า • เข้าถึงเครือข่ายเอเจนต์ทั่วประเทศ
            </p>
          </div>
          <button 
            type="button" 
            onclick="closeConsignModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="bg-amber-50 border border-amber-200 p-2.5 rounded-lg text-[11px] text-amber-900 leading-snug space-y-1">
          <div class="font-bold flex items-center gap-1.5 text-amber-950">
            <span class="icon-circle w-3.5 h-3.5 inline-flex align-middle"><i data-lucide="sparkles" class="w-2 h-2 stroke-[1.5]"></i></span>
            <span>เกณฑ์การแบ่งคอมมิชชั่นตามมติ 26 ต.ค. 69 (ข้อ 9):</span>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1 text-[10.5px]">
            <div class="p-1.5 rounded-md bg-white/80 border border-amber-200">
              <strong class="text-neutral-900 block">🔒 สัญญาปิด (Exclusive)</strong>
              <span class="text-emerald-700 font-extrabold">รับคอมมิชชั่น 60%</span>
              <span class="text-neutral-500 block text-[9.5px]">การันตียอดขาย คุ้มครอง 6-12 ด.</span>
            </div>
            <div class="p-1.5 rounded-md bg-white/80 border border-amber-200">
              <strong class="text-neutral-900 block">🔓 สัญญาเปิด (Open)</strong>
              <span class="text-neutral-800 font-extrabold">รับคอมมิชชั่น 50%</span>
              <span class="text-neutral-500 block text-[9.5px]">เจ้าของร่วมขายอิสระ</span>
            </div>
          </div>
          <p class="text-[9.5px] text-neutral-500 pt-0.5 leading-tight">
            * แบ่งค่าคอมมิชชั่น 3 ฝ่ายชัดเจน: 1. Sales เจ้าของ Listing • 2. Sales ผู้แชร์/ส่งต่อลูกค้า • 3. บริษัท
          </p>
        </div>

        <form onsubmit="handleConsignSubmit(event)" class="space-y-2.5 text-xs">
          <input type="text" id="consign-hp-website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;opacity:0;height:0;width:0;" aria-hidden="true">
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-medium mb-1">ประเภททรัพย์ <span class="text-red-500">*</span></label>
              <select id="consign-type" required class="w-full border rounded-lg p-2 bg-gray-50 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
                <option value="ทาวน์โฮม">ทาวน์โฮม / ทาวน์เฮ้าส์</option>
                <option value="บ้านเดี่ยว">บ้านเดี่ยว / บ้านแฝด</option>
                <option value="คอนโด">คอนโดมิเนียม</option>
                <option value="ที่ดิน">ที่ดินเปล่า</option>
                <option value="อาคารพาณิชย์">อาคารพาณิชย์ / ตึกแถว</option>
              </select>
            </div>
            <div>
              <label class="block font-medium mb-1">รูปแบบการฝากขาย</label>
              <select id="consign-contract-mode" class="w-full border rounded-lg p-2 bg-gray-50 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
                <option value="exclusive_6m">🔒 สัญญาปิด (6 เดือน)</option>
                <option value="exclusive_12m">🔒 สัญญาปิด (12 เดือน)</option>
                <option value="exclusive_3m">🔒 สัญญาปิด (3 เดือน)</option>
                <option value="open">🔓 สัญญาเปิด (ทั่วไป)</option>
                <option value="unsure">💬 ขอปรึกษาก่อน</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block font-medium mb-1">ชื่อโครงการ / ทำเล / ซอย / ถนน <span class="text-red-500">*</span></label>
            <input type="text" id="consign-title" required placeholder="เช่น ม.พฤกษา 12 คลองสาม ปทุมธานี" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-medium mb-1">ราคาที่ต้องการขาย (บาท) <span class="text-red-500">*</span></label>
              <input type="number" id="consign-price" required placeholder="เช่น 2500000" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
            </div>
            <div>
              <label class="block font-medium mb-1">ขนาดพื้นที่ (ตร.ว. / ตร.ม.)</label>
              <input type="text" id="consign-size" placeholder="เช่น 24 ตร.ว." class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-medium mb-1">ชื่อเจ้าของทรัพย์ / ผู้ส่ง <span class="text-red-500">*</span></label>
              <input type="text" id="consign-name" required placeholder="เช่น คุณสมบัติ" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
            </div>
            <div>
              <label class="block font-medium mb-1">เบอร์โทรศัพท์ <span class="text-red-500">*</span></label>
              <input type="tel" id="consign-phone" required placeholder="08x-xxx-xxxx" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
            </div>
          </div>

          <div>
            <label class="block font-medium mb-1">แนบรูปถ่ายทรัพย์ / โฉนด (ถ้ามี)</label>
            <input type="file" accept="image/*" class="w-full border rounded-lg p-1.5 bg-gray-50 text-[11px]">
            <p class="text-[10px] text-gray-400 mt-0.5">แนบรูปช่วยให้ประเมินราคาและปล่อยขายได้ไวยิ่งขึ้น</p>
          </div>

          <div>
            <label class="block font-medium mb-1">รายละเอียดเพิ่มเติม / พิกัด / โน้ต (ถ้ามี)</label>
            <input type="text" id="consign-note" placeholder="เช่น 3 นอน 2 น้ำ รีโนเวทใหม่ หรือลิงก์ Google Maps" class="w-full border rounded-lg p-2 outline-none focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900">
          </div>

          <button type="submit" id="consign-submit-btn" class="w-full bg-[#C2A460] hover:bg-[#A98B45] text-neutral-900 font-bold py-2.5 rounded-xl shadow-xs text-xs mt-2 flex items-center justify-center gap-1.5 active:scale-95 transition-all">
            <span class="icon-circle w-4 h-4"><i data-lucide="send" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>ยืนยันส่งข้อมูลฝากขาย (ฟรี)</span>
          </button>
        </form>
      </div>
    </div>

    <!-- 🤝 Member Get Member (MGM) Referral Modal -->
    <div id="mgm-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card-sm space-y-3.5">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <h3 class="font-bold text-sm text-gray-900 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5"><i data-lucide="users" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>ชวนเพื่อนมาเป็น Agent (MGM)</span>
          </h3>
          <button 
            type="button" 
            onclick="closeMgmModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="bg-gray-50 border border-gray-200 p-3 rounded-2xl text-xs space-y-1.5 text-gray-800 border-l-4 border-[#C2A460]">
          <div class="font-bold flex items-center gap-1.5 text-gray-900 text-[13px]">
            <span class="icon-circle w-4 h-4"><i data-lucide="coins" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>สิทธิประโยชน์ผู้แนะนำตัวแทน (มติ 26 ต.ค. 69 ข้อ 3):</span>
          </div>
          <ul class="text-[11px] leading-relaxed text-gray-700 space-y-1 pl-1">
            <li class="flex items-start gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-[#8B0000] shrink-0 mt-1.5"></span>
              <span>รับ <strong class="text-[#8B0000]">ส่วนแบ่ง 3% จากยอดขาย</strong> ของตัวแทนที่ตนเชิญเข้ามา (ช่วง 6 เดือนแรก / <strong>ขั้นต่ำ 500 บาท</strong> สำหรับคนเชิญทุกดีล)</span>
            </li>
            <li class="flex items-start gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0 mt-1.5"></span>
              <span>รับ <strong class="text-emerald-700">100 แต้มสะสม</strong> ทันทีเมื่อเพื่อนเริ่มพาลูกค้าชมบ้านหรือส่งทรัพย์เข้าคลัง</span>
            </li>
            <li class="flex items-start gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-neutral-400 shrink-0 mt-1.5"></span>
              <span class="text-[10px] text-neutral-500">🛡️ กฎป้องกัน Tricky: มีระบบคัดกรอง ป้องกันการเชิญคนมาดองในระบบ (ตัวแทนต้อง Active พาลูกค้าชมจริง)</span>
            </li>
          </ul>
        </div>

        <div class="space-y-1 text-xs">
          <label class="block font-medium text-gray-700">ลิงก์ชวนเพื่อนของคุณ (ฝังรหัสตัวแทน):</label>
          <div class="flex gap-1.5">
            <input type="text" id="mgm-link-input" readonly value="https://thenassty-cpu.github.io/siwasup-cobroker-os/?join_ref=AG-บัวรา" 
                   class="flex-1 bg-gray-100 border rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-gray-700 outline-none">
            <button onclick="copyMgmLink()" class="bg-neutral-900 hover:bg-neutral-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shadow-xs flex items-center gap-1 active:scale-95 transition-all">
              <span class="icon-circle w-3.5 h-3.5"><i data-lucide="copy" class="w-2 h-2 stroke-[1.5]"></i></span>
              <span>คัดลอก</span>
            </button>
          </div>
        </div>

        <!-- MGM QR Code -->
        <div class="text-center p-2 bg-gray-50 rounded-xl border border-gray-200 space-y-1">
          <div class="text-[10px] text-gray-500 font-medium">ให้เพื่อนสแกน QR สมัครทันที</div>
          <img id="mgm-qr-img" src="https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=https://thenassty-cpu.github.io/siwasup-cobroker-os/?join_ref=AG-%E0%B8%9A%E0%B8%B1%E0%B8%A7%E0%B8%A3%E0%B8%B2" 
               alt="MGM QR" class="w-32 h-32 mx-auto border p-1 bg-white rounded-lg shadow-xs">
        </div>
      </div>
    </div>

    <!-- 💬 Homerun-Style "เสนอราคา" (Submit Offer) Modal -->
    <div id="offer-modal" onclick="if(event.target === this) closeOfferModal()" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6 sm:!p-4 z-50">
      <div class="modal-card max-w-2xl space-y-3.5 max-h-[82dvh] sm:max-h-[88dvh] overflow-y-auto custom-scrollbar !p-4 sm:!p-5 bg-white rounded-3xl shadow-2xl border border-neutral-200/80">
        
        <!-- Sticky Header with Digital Luxury Theme & Pinned Close Button -->
        <div class="sticky top-0 z-20 flex justify-between items-center bg-white/95 backdrop-blur-md border-b border-neutral-200/80 pb-3 -mt-1 pt-1">
          <div class="flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B0000] to-[#5A0000] text-[#E5C985] flex items-center justify-center shadow-xs border border-[#C2A460]/40 shrink-0">
              <i data-lucide="badge-dollar-sign" class="w-4 h-4 stroke-[2]"></i>
            </span>
            <div>
              <h3 class="font-bold text-base text-neutral-900 leading-tight flex items-center gap-2">
                <span>ยื่นเสนอราคา</span>
                <span class="text-[10px] px-2 py-0.5 rounded-full bg-[#FAF7F2] text-[#8C734B] border border-[#DFD3C3] font-semibold">Fast Offer System</span>
              </h3>
              <p class="text-[11px] text-neutral-500">กรอกราคาที่ต้องการเสนอและข้อมูลติดต่อเพื่อดำเนินการยื่นข้อเสนอซื้อ</p>
            </div>
          </div>
          <button 
            type="button" 
            onclick="closeOfferModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <i data-lucide="x" class="w-5 h-5 stroke-[2.5]"></i>
          </button>
        </div>

        <!-- Property Summary Banner (Luxury Warm Alabaster) -->
        <div id="offer-prop-info" class="bg-[#FAF9F6] border border-neutral-200/90 p-3 rounded-2xl text-xs space-y-1"></div>

        <form id="homerun-offer-form" onsubmit="handleOfferSubmit(event)" class="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs" novalidate>
          <!-- Left Column: Offer Price & Buyer Details -->
          <div class="md:col-span-7 space-y-3">
            <!-- รูปแบบที่ต้องการซื้อ (เงินสด / สินเชื่อ) -->
            <div>
              <label class="block font-bold text-neutral-700 mb-1.5">รูปแบบที่ต้องการซื้อ <span class="text-red-500">*</span></label>
              <div class="grid grid-cols-2 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="offer_PurchaseType" value="เงินสด" checked class="peer sr-only" onchange="updateOfferSummaryBox()">
                  <div class="p-2.5 rounded-xl border border-neutral-200 bg-white peer-checked:border-[#C2A460] peer-checked:bg-[#FAF7F2] peer-checked:text-[#8C734B] font-bold text-center transition-all flex items-center justify-center gap-1.5 shadow-2xs">
                    <i data-lucide="banknote" class="w-4 h-4"></i>
                    <span>ซื้อเงินสด</span>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="offer_PurchaseType" value="สินเชื่อธนาคาร" class="peer sr-only" onchange="updateOfferSummaryBox()">
                  <div class="p-2.5 rounded-xl border border-neutral-200 bg-white peer-checked:border-[#C2A460] peer-checked:bg-[#FAF7F2] peer-checked:text-[#8C734B] font-bold text-center transition-all flex items-center justify-center gap-1.5 shadow-2xs">
                    <i data-lucide="landmark" class="w-4 h-4"></i>
                    <span>ขอสินเชื่อ</span>
                  </div>
                </label>
              </div>
            </div>

            <!-- ราคาที่ต้องการเสนอ (พร้อมปุ่มลัดส่วนลดต่อรองได้สูงสุดถึง -50% ตามมติ 26 ต.ค. 69 ข้อ 20) -->
            <div>
              <div class="flex justify-between items-baseline mb-1">
                <label class="font-bold text-neutral-700 flex items-center gap-1.5">
                  <span>ราคาที่ต้องการเสนอซื้อ (บาท)</span>
                  <span class="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-amber-50 text-amber-800 border border-amber-200">ต่อรองได้สูงสุด -50%</span>
                </label>
                <span id="offer-discount-percent" class="text-[11px] font-bold text-emerald-700"></span>
              </div>
              <div class="relative">
                <input type="text" id="offer-amount-input" required placeholder="เช่น 2,850,000" 
                       class="w-full border border-neutral-200 rounded-xl p-2.5 pl-8 text-base font-extrabold text-[#8B0000] outline-none focus:ring-1 focus:ring-[#C2A460] focus:border-[#C2A460] transition font-mono bg-white"
                       oninput="formatCurrencyInput(this); updateOfferSummaryBox();">
                <span class="absolute left-3 top-3 text-neutral-400 font-bold">฿</span>
              </div>

              <!-- ปุ่มลัดคำนวณส่วนลด 1-Click (ข้อ 20: ต่อรองสูงสุด -50%) -->
              <div class="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                <span class="text-[10px] font-semibold text-neutral-400 shrink-0">ปุ่มลัดส่วนลด:</span>
                <button type="button" onclick="applyQuickOfferDiscount(5)" class="px-2 py-0.5 rounded-lg border border-neutral-200 hover:border-neutral-800 bg-white text-neutral-700 text-[10.5px] font-bold transition active:scale-95 shrink-0">-5%</button>
                <button type="button" onclick="applyQuickOfferDiscount(10)" class="px-2 py-0.5 rounded-lg border border-neutral-200 hover:border-neutral-800 bg-white text-neutral-700 text-[10.5px] font-bold transition active:scale-95 shrink-0">-10%</button>
                <button type="button" onclick="applyQuickOfferDiscount(15)" class="px-2 py-0.5 rounded-lg border border-neutral-200 hover:border-neutral-800 bg-white text-neutral-700 text-[10.5px] font-bold transition active:scale-95 shrink-0">-15%</button>
                <button type="button" onclick="applyQuickOfferDiscount(20)" class="px-2 py-0.5 rounded-lg border border-neutral-200 hover:border-neutral-800 bg-white text-neutral-700 text-[10.5px] font-bold transition active:scale-95 shrink-0">-20%</button>
                <button type="button" onclick="applyQuickOfferDiscount(30)" class="px-2 py-0.5 rounded-lg border border-neutral-200 hover:border-neutral-800 bg-white text-neutral-700 text-[10.5px] font-bold transition active:scale-95 shrink-0">-30%</button>
                <button type="button" onclick="applyQuickOfferDiscount(50)" class="px-2.5 py-0.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10.5px] font-extrabold transition active:scale-95 shrink-0">-50% (เพดานสูงสุด)</button>
              </div>
              
              <!-- ข้อความช่วยเหลือ & กล่องแจ้งเตือนเมื่อลดเกิน 50% (จะ disable ปุ่มส่งทันที) -->
              <div class="mt-1.5 space-y-1">
                <p id="offer-price-hint" class="text-[10.5px] text-neutral-400">
                  ระบุราคาที่ต้องการเสนอซื้ออย่างอิสระ ระบบจะประเมินความเป็นไปได้อัตโนมัติ
                </p>
                <div id="offer-exceed-warning" class="hidden p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center gap-2 font-medium">
                  <i data-lucide="alert-circle" class="w-4 h-4 shrink-0 text-rose-600"></i>
                  <span>ราคาที่เสนอซื้อต่ำกว่าเกณฑ์การพิจารณาเบื้องต้น กรุณาระบุราคาเสนอซื้อใหม่</span>
                </div>
              </div>
            </div>

            <!-- วางเงินมัดจำจะซื้อจะขาย -->
            <div class="p-3 rounded-xl bg-[#FAF9F6] border border-neutral-200/80 space-y-1.5">
              <div class="flex justify-between items-center text-xs">
                <span class="font-bold text-neutral-700 flex items-center gap-1">
                  <i data-lucide="shield-check" class="w-3.5 h-3.5 text-[#C2A460]"></i>
                  <span>เงินมัดจำทำสัญญาจะซื้อจะขาย</span>
                </span>
                <span id="offer-deposit-display" class="font-bold text-[#8B0000] font-mono">฿50,000</span>
              </div>
              <p class="text-[10px] text-neutral-500 leading-tight">
                * วางมัดจำเข้าบัญชีนิติบุคคล <strong>บจก. ศิวาทรัพย์ แอสเซท</strong> เพื่อล็อกสิทธิ์และทำสัญญาจะซื้อจะขายอย่างเป็นทางการ
              </p>
            </div>

            <!-- ข้อมูลผู้เสนอซื้อ -->
            <div class="space-y-2 pt-1 border-t border-neutral-100">
              <div class="font-bold text-neutral-800 text-xs flex items-center gap-1.5">
                <i data-lucide="user" class="w-3.5 h-3.5 text-neutral-500"></i>
                <span>ข้อมูลผู้เสนอซื้อ</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label class="block text-[11px] font-medium text-neutral-600 mb-0.5">ชื่อ-นามสกุล <span class="text-red-500">*</span></label>
                  <input type="text" id="offer-buyer-name" required placeholder="เช่น คุณสมชาย มุ่งมั่น" class="w-full border border-neutral-200 rounded-xl p-2 text-xs outline-none focus:ring-1 focus:ring-[#C2A460] focus:border-[#C2A460] bg-white">
                </div>
                <div>
                  <label class="block text-[11px] font-medium text-neutral-600 mb-0.5">เบอร์โทรศัพท์ <span class="text-red-500">*</span></label>
                  <input type="tel" id="offer-buyer-phone" required placeholder="08x-xxx-xxxx" class="w-full border border-neutral-200 rounded-xl p-2 text-xs outline-none focus:ring-1 focus:ring-[#C2A460] focus:border-[#C2A460] bg-white">
                </div>
              </div>
              <div>
                <label class="block text-[11px] font-medium text-neutral-600 mb-0.5">LINE ID / ช่องทางติดต่อเพิ่มเติม (ถ้ามี)</label>
                <input type="text" id="offer-buyer-line" placeholder="เช่น somchai_line" class="w-full border border-neutral-200 rounded-xl p-2 text-xs outline-none focus:ring-1 focus:ring-[#C2A460] focus:border-[#C2A460] bg-white">
              </div>
              <div>
                <label class="block text-[11px] font-medium text-neutral-600 mb-0.5">เงื่อนไขเพิ่มเติม / วันที่สะดวกโอนกรรมสิทธิ์</label>
                <textarea id="offer-buyer-note" rows="2" placeholder="เช่น ขอตรวจโครงสร้างบ้านก่อนโอน หรือต้องการกู้ 100%" class="w-full border border-neutral-200 rounded-xl p-2 text-xs outline-none focus:ring-1 focus:ring-[#C2A460] focus:border-[#C2A460] bg-white resize-none"></textarea>
              </div>
            </div>
          </div>

          <!-- Right Column: Offer Summary Box & Actions -->
          <div class="md:col-span-5 flex flex-col justify-between space-y-3">
            <div class="space-y-3">
              <!-- Summary Card (Digital Luxury Style) -->
              <div class="bg-[#FAF9F6] border border-[#C2A460]/40 rounded-2xl p-3.5 space-y-2.5">
                <div class="flex items-center justify-between border-b border-neutral-200/80 pb-2">
                  <span class="font-bold text-neutral-800 flex items-center gap-1.5">
                    <i data-lucide="file-check-2" class="w-4 h-4 text-[#C2A460]"></i>
                    <span>สรุปข้อเสนอซื้อ</span>
                  </span>
                  <span id="offer-summary-type-badge" class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-900 text-white">ซื้อเงินสด</span>
                </div>

                <div class="space-y-1.5 text-[11px]">
                  <div class="flex justify-between text-neutral-500">
                    <span>ราคาตั้งขายเดิม:</span>
                    <span id="offer-summary-original-price" class="font-mono line-through">-</span>
                  </div>
                  <div class="flex justify-between items-baseline">
                    <span class="font-semibold text-neutral-700">ราคาที่เสนอซื้อ:</span>
                    <span id="offer-summary-final-price" class="font-mono font-black text-sm text-[#8B0000]">-</span>
                  </div>
                  <div class="flex justify-between text-neutral-500 pt-1 border-t border-neutral-200/60">
                    <span>ส่วนต่างราคา:</span>
                    <span id="offer-summary-diff" class="font-mono font-semibold text-emerald-700">-</span>
                  </div>
                </div>

                <div class="p-2.5 rounded-xl bg-white border border-neutral-200 text-[10px] space-y-1 text-neutral-600">
                  <div class="font-bold text-neutral-800 flex items-center gap-1">
                    <i data-lucide="clock" class="w-3 h-3 text-[#C2A460]"></i>
                    <span>กระบวนการพิจารณา:</span>
                  </div>
                  <p class="leading-relaxed text-neutral-500">
                    ฝ่ายประสานงานจะนำข้อเสนอเข้าบอร์ดพิจารณาและตอบกลับผลการอนุมัติภายใน 24-48 ชั่วโมง
                  </p>
                </div>
              </div>

              <!-- Document Download Box inside Offer Modal (Role-aware) -->
              <div id="offer-modal-docs-box" class="bg-white border border-neutral-200 rounded-xl p-2.5 space-y-1.5"></div>

              <!-- 🛡️ PDPA Consent Checkbox -->
              <div class="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-1">
                <label class="flex items-start gap-2 text-[11px] text-neutral-600 cursor-pointer select-none">
                  <input type="checkbox" id="offer-pdpa-consent" required checked class="mt-0.5 w-3.5 h-3.5 rounded text-[#8B0000] focus:ring-[#C2A460] border-neutral-300 shrink-0">
                  <span class="leading-tight text-[10px]">
                    ยินยอมให้ บจก. ศิวาทรัพย์ แอสเซท และตัวแทนผู้ดูแล จัดเก็บข้อมูลเพื่อการนัดหมายและยื่นข้อเสนอซื้อตาม <button type="button" onclick="openPrivacyPolicyModal()" class="text-[#8B0000] underline font-semibold cursor-pointer">นโยบายความเป็นส่วนตัว (PDPA)</button>
                  </span>
                </label>
              </div>
            </div>

            <!-- Submit Button (Digital Luxury Gold) -->
            <div class="pt-1 space-y-1.5">
              <button type="submit" id="offer-submit-btn" class="w-full bg-gradient-to-r from-[#C2A460] via-[#E5CF94] to-[#A98B45] text-neutral-950 font-bold py-3 px-3 rounded-xl shadow-md text-xs flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer hover:opacity-95">
                <i data-lucide="send" class="w-4 h-4"></i>
                <span id="offer-submit-btn-text">ยืนยันการยื่นเสนอราคา</span>
              </button>
              <p class="text-[10px] text-center text-neutral-400">ระบบจะส่งข้อเสนอเข้าแผงบริหารและแจ้งเตือนผ่าน LINE Official อัตโนมัติ</p>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- 📥 Owner Leads Management Modal (สำหรับแอดมินบัว/เจี๊ยบ) -->
    <div id="owner-leads-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card space-y-3.5">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <h3 class="font-bold text-sm text-gray-900 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5"><i data-lucide="inbox" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>รายการทรัพย์ฝากขายใหม่ (Lead Magnet)</span>
          </h3>
          <button 
            type="button" 
            onclick="closeOwnerLeadsModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="flex items-center gap-1.5 bg-gray-100 p-1 rounded-lg text-[11px] font-bold">
          <button type="button" id="owner-leads-tab-active" onclick="setOwnerLeadsFilter('active')" class="flex-1 py-1.5 px-2.5 rounded-md bg-white text-gray-900 shadow-xs transition-all cursor-pointer">รอดำเนินการ / ใช้งาน</button>
          <button type="button" id="owner-leads-tab-all" onclick="setOwnerLeadsFilter('all')" class="flex-1 py-1.5 px-2.5 rounded-md text-gray-500 hover:text-gray-800 transition-all cursor-pointer">ทั้งหมด</button>
          <button type="button" id="owner-leads-tab-archived" onclick="setOwnerLeadsFilter('archived')" class="flex-1 py-1.5 px-2.5 rounded-md text-gray-500 hover:text-gray-800 transition-all cursor-pointer">เก็บถาวร / ไม่รับ</button>
        </div>

        <div id="owner-leads-container" class="space-y-2 text-xs max-h-[58vh] overflow-y-auto pr-0.5">
          <!-- Dynamically populated -->
        </div>
      </div>
    </div>

    <!-- 📋 My Contracts & Intakes Modal (สำหรับเซลล์ดูสัญญาและงานฝากขายที่ตัวเองรับผิดชอบ) -->
    <div id="agent-contracts-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card space-y-3">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <div>
            <h3 class="font-bold text-sm text-gray-900 flex items-center gap-1.5">
              <span class="icon-circle w-5 h-5"><i data-lucide="file-text" class="w-3 h-3 stroke-[1.5]"></i></span>
              <span>สัญญาและงานฝากขายของฉัน</span>
            </h3>
            <p class="text-[10px] text-gray-500">แสดงเฉพาะสัญญาและรายการฝากขายที่คุณเป็นผู้รับผิดชอบ</p>
          </div>
          <button 
            type="button" 
            onclick="closeMyContractsModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 bg-gray-100 p-1 rounded-lg text-[11px] font-bold">
            <button type="button" id="tab-my-contracts" onclick="switchMyContractsTab('contracts')" class="px-2.5 py-1 rounded-md bg-neutral-900 text-white transition">
              📄 สัญญาแต่งตั้ง (<span id="my-contracts-count">0</span>)
            </button>
            <button type="button" id="tab-my-intakes" onclick="switchMyContractsTab('intakes')" class="px-2.5 py-1 rounded-md text-gray-600 hover:text-gray-900 transition">
              📥 งานฝากขาย (<span id="my-intakes-count">0</span>)
            </button>
          </div>
          <button type="button" onclick="closeMyContractsModal(); openConsignModal();" class="bg-[#C2A460] hover:bg-[#A98B45] text-neutral-900 font-bold text-[10.5px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition active:scale-95">
            <span>+ ส่งฝากขายใหม่</span>
          </button>
        </div>

        <div>
          <input type="text" id="my-contracts-search" oninput="renderMyContractsView()" placeholder="ค้นหาชื่อโครงการ, เลขสัญญา, ชื่อเจ้าของ, รหัส SWC..." class="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-gray-50 outline-none focus:ring-1 focus:ring-neutral-900">
        </div>

        <div id="my-contracts-container" class="space-y-2.5 text-xs max-h-[58vh] overflow-y-auto pr-0.5">
          <div class="text-center py-6 text-gray-400">กำลังโหลดข้อมูลสัญญา...</div>
        </div>
      </div>
    </div>

    <!-- 💰 Edit Price Modal (สำหรับเจ้าของ/แอดมิน บัว & กูล) -->
    <div id="edit-price-modal" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card-sm space-y-3.5">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <h3 class="font-bold text-sm text-gray-900 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5"><i data-lucide="edit-3" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>แก้ไขราคาขาย (แอดมิน บัว & กูล)</span>
          </h3>
          <button 
            type="button" 
            onclick="closeEditPriceModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div id="edit-price-prop-info" class="bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs space-y-0.5"></div>

        <form onsubmit="handleEditPriceSubmit(event)" class="space-y-3 text-xs">
          <div>
            <label class="block font-medium mb-1 text-gray-700">ราคาขายใหม่ (บาท) <span class="text-red-500">*</span></label>
            <input type="number" id="new-price-input" required placeholder="เช่น 3390000" 
                   class="w-full border-2 border-gray-300 rounded-lg p-2.5 outline-none focus:border-[#990000] focus:ring-1 focus:ring-[#990000] font-extrabold text-base text-gray-900 bg-white">
            <p class="text-[10px] text-gray-400 mt-1">ระบบจะคำนวณยอดเงินค่าคอมมิชชั่นของเอเจนต์ใหม่ให้อัตโนมัติ</p>
          </div>

          <div class="flex items-center gap-2 p-2 bg-amber-50 rounded-lg border border-amber-200">
            <input type="checkbox" id="mark-hot-deal" class="rounded text-amber-600 focus:ring-amber-500">
            <label for="mark-hot-deal" class="text-[11px] font-bold text-amber-900 cursor-pointer flex items-center gap-1.5">
              <span class="icon-circle w-3.5 h-3.5"><i data-lucide="flame" class="w-2 h-2 stroke-[1.5]"></i></span>
              <span>แปะป้าย "ลดราคาพิเศษ (Hot Deal)"</span>
            </label>
          </div>

          <button type="submit" class="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-bold py-2.5 rounded-xl shadow-xs text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all">
            <span class="icon-circle w-4 h-4"><i data-lucide="save" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>บันทึกราคาใหม่ทันที</span>
          </button>
        </form>
      </div>
    </div>

    <!-- Instant Bundle Floating Action Bar (White 60% Glassmorphism + Satin Gold 10%) -->
    <div id="bundle-bar" role="region" aria-label="เครื่องมือมัดรวมส่งลูกค้า" class="hidden fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white/95 backdrop-blur-md text-gray-900 px-2 sm:px-2.5 py-2 md:p-3 z-[46] shadow-[0_10px_28px_rgba(15,23,42,0.18)] items-center justify-between gap-1.5 sm:gap-2 border-t-2 border-[#C2A460] border-x border-b border-gray-200 rounded-t-xl">
      <div class="min-w-0 flex-1 overflow-hidden">
        <div class="font-extrabold text-xs text-gray-900 flex items-center gap-1.5 whitespace-nowrap">
          <span class="icon-circle w-5 h-5 shrink-0"><i data-lucide="package" class="w-3 h-3 stroke-[1.5]"></i></span>
          <span class="truncate">มัดรวม<span class="hidden md:inline">ส่งลูกค้า</span> (<span id="bundle-count" class="text-[#990000]">0</span><span class="hidden min-[360px]:inline"> หลัง</span>)</span>
        </div>
        <div class="hidden md:block text-[10px] text-gray-500">สร้างหน้าเว็บ VIP + แคปชั่นส่งในไลน์</div>
      </div>
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button type="button" onclick="if(typeof openSavedDrawer==='function'){openSavedDrawer();}" class="hidden md:flex text-[11px] font-semibold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 items-center gap-1 cursor-pointer">
          <span>ตะกร้า</span>
          <span data-saved-count class="font-bold">0</span>
        </button>
        <button type="button" onclick="clearBundleSelection()" aria-label="ล้างรายการมัดรวม" class="min-h-[38px] md:min-h-0 text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 px-2 py-1 rounded-xl md:rounded-lg transition cursor-pointer">
          ล้าง
        </button>
        <button type="button" onclick="openBundleModal()" class="min-h-[40px] md:min-h-0 bg-siwasup-gold hover:opacity-95 text-gray-950 font-extrabold py-1.5 px-2.5 min-[360px]:px-3 rounded-xl md:rounded-lg text-xs shadow-xs flex items-center gap-1.5 active:scale-95 transition cursor-pointer whitespace-nowrap">
          <span class="icon-circle w-4 h-4 shrink-0"><i data-lucide="send" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
          <span>ส่ง<span class="hidden min-[360px]:inline">ลูกค้า</span>ทันที</span>
        </button>
      </div>
    </div>

    <!-- 📦 Instant Bundle Modal (มัดรวมส่งลูกค้า VIP Micro-Catalog & Flex Carousel) -->
    <div id="bundle-modal" class="hidden modal-backdrop">
      <div class="modal-card space-y-3.5 max-w-lg">
        <!-- Sticky Header with Pinned Close Button ("คาไว้" ตลอดเวลา ไม่เลื่อนตามสกอร์) -->
        <div class="sticky top-0 z-30 -mx-5 -mt-5 px-5 pt-4 pb-3 bg-white/95 backdrop-blur-md border-b border-neutral-200/80 flex items-center justify-between shrink-0 shadow-xs rounded-t-[1.5rem]">
          <h3 class="font-bold text-sm sm:text-base text-gray-800 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5 bg-[#C2A460] text-gray-950"><i data-lucide="package" class="w-3 h-3 stroke-[2]"></i></span>
            <span>มัดรวมส่งลูกค้า (VIP Micro-Catalog)</span>
          </h3>
          <div class="flex items-center gap-2">
            <button type="button" onclick="clearBundleSelection(); closeBundleModal();" class="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 transition-all font-medium flex items-center gap-1">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
              <span>ล้างทั้งหมด</span>
            </button>
            <button 
              type="button" 
              onclick="closeBundleModal()" 
              aria-label="ปิดหน้าต่าง"
              class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label for="bundle-client-name" class="block font-medium text-xs text-gray-700 flex items-center gap-1.5">
              <span class="icon-circle w-4 h-4"><i data-lucide="user" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
              <span>ชื่อลูกค้าผู้รับ (ใส่เพื่อเพิ่มความประทับใจ VIP):</span>
            </label>
            <span id="bundle-track-badge" class="text-[9.5px] font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">กำลังเตรียม &amp;t=...</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <input type="text" id="bundle-client-name" value="" maxlength="25" oninput="scheduleBundleTrackTag(); updateBundlePreview()"
                   placeholder="ใส่ชื่อลูกค้า เช่น คุณวิชัย (ไม่บังคับ)" 
                   class="w-full border rounded-lg p-2 text-xs font-semibold focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900 outline-none bg-gray-50">
            <input type="text" id="bundle-client-note" maxlength="60" oninput="scheduleBundleTrackTag(); updateBundlePreview()"
                   placeholder="โน้ตส่วนตัว (ไม่แสดงให้ลูกค้าเห็น เช่น งบ 4 ล.)"
                   class="w-full border rounded-lg p-2 text-xs focus:ring-1 focus:ring-neutral-900 focus:border-neutral-900 outline-none bg-gray-50">
          </div>
        </div>

        <!-- Selected Properties List Preview -->
        <div class="space-y-1">
          <div class="text-xs font-bold text-gray-800 flex items-center justify-between">
            <span class="flex items-center gap-1.5">
              <span class="icon-circle w-4 h-4"><i data-lucide="home" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
              <span>รายการทรัพย์ที่คัดสรร (<span id="bundle-modal-count">0</span> หลัง):</span>
            </span>
            <span class="text-[10px] text-gray-400 font-normal">กด ✕ เพื่อเอาออกได้</span>
          </div>
          <div id="bundle-selected-list" class="max-h-32 overflow-y-auto space-y-1.5 pr-1"></div>
        </div>

        <!-- Preview Format Toggle (Flex Carousel Cards vs Text Caption) -->
        <div class="space-y-2 pt-1 border-t border-gray-100">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5 bg-gray-100 p-0.5 rounded-xl border border-gray-200">
              <button type="button" id="bundle-tab-cards" onclick="switchBundleTab('cards')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#1D1D1D] text-white transition-all shadow-xs flex items-center gap-1">
                <span>🎴 การ์ดรูปสไลด์ (Flex)</span>
              </button>
              <button type="button" id="bundle-tab-text" onclick="switchBundleTab('text')" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-gray-600 hover:text-gray-900 transition-all flex items-center gap-1">
                <span>📝 แคปชั่นข้อความ</span>
              </button>
            </div>
            <span class="text-[10px] text-emerald-800 bg-emerald-50 font-bold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>LINE Ready</span>
            </span>
          </div>

          <!-- Tab 1: Live Interactive Card Carousel Preview -->
          <div id="bundle-cards-view" class="space-y-1.5">
            <div class="text-[10.5px] text-gray-500 flex items-center justify-between">
              <span>ตัวอย่าง Card Carousel ใน LINE (ปัดซ้าย-ขวาได้):</span>
              <span class="text-[10px] text-gray-400">เลื่อนดูการ์ด &rarr;</span>
            </div>
            <div id="bundle-cards-carousel" class="flex gap-2.5 overflow-x-auto pb-2 pt-1 no-scrollbar">
              <!-- Dynamically injected via renderBundleCardsPreview() -->
            </div>
          </div>

          <!-- Tab 2: Generated Text Preview for LINE -->
          <div id="bundle-text-view" class="space-y-1.5 hidden">
            <div class="bg-gray-100 border border-gray-300 rounded-lg p-2.5 text-[11px] text-gray-700 whitespace-pre-wrap font-sans leading-relaxed select-all max-h-36 overflow-y-auto" id="bundle-text-preview"></div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="space-y-2 pt-1">
          <button type="button" onclick="sendBundleAsFlexCarousel()" class="w-full bg-[#06C755] hover:bg-[#05a844] text-white font-extrabold py-3 px-4 rounded-xl text-xs shadow-md flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer">
            <span class="text-sm">🎴</span>
            <span>แชร์เป็นการ์ดรูปสไลด์ใน LINE (Flex Carousel)</span>
          </button>
          
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="copyBundleMessage()" class="bg-neutral-900 hover:bg-neutral-800 text-white font-bold py-2.5 px-3 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer">
              <span class="icon-circle w-4 h-4"><i data-lucide="copy" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
              <span>คัดลอกแคปชั่น</span>
            </button>
            <button type="button" onclick="sendBundleToLine()" class="bg-white hover:bg-gray-50 border border-gray-300 text-gray-800 font-bold py-2.5 px-3 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer">
              <span class="w-4 h-4 rounded-full bg-[#06C755] text-white flex items-center justify-center text-[9px] font-black shrink-0">L</span>
              <span>ส่ง LINE (ลิงก์เว็บ)</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 🖨️ Auto PDF Vinyl Sign Generator Modal -->
    <div id="vinyl-modal" class="hidden modal-backdrop">
      <div class="modal-card space-y-4 max-w-lg">
        <!-- Sticky Header with Pinned Close Button ("คาไว้" ตลอดเวลา ไม่เลื่อนตามสกอร์) -->
        <div class="sticky top-0 z-30 -mx-5 -mt-5 px-5 pt-4 pb-3 bg-white/95 backdrop-blur-md border-b border-neutral-200/80 flex items-center justify-between shrink-0 shadow-xs rounded-t-[1.5rem]">
          <h3 class="font-bold text-sm sm:text-base text-gray-800 flex items-center gap-1.5">
            <span class="icon-circle w-5 h-5 bg-amber-600 text-white"><i data-lucide="printer" class="w-3 h-3 stroke-[1.5]"></i></span>
            <span>Auto PDF Vinyl Sign Generator (ป้ายไวนิลหน้าบ้าน)</span>
          </h3>
          <button 
            type="button" 
            onclick="closeVinylModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- Live Vinyl Sign Preview Container -->
        <div class="space-y-1">
          <div class="flex justify-between items-center text-xs text-gray-500">
            <span class="font-medium">ตัวอย่างป้ายไวนิลจริง (Live Preview):</span>
            <span id="vinyl-preview-dims" class="text-[10px] bg-gray-100 text-gray-700 font-mono px-2 py-0.5 rounded">120 x 80 ซม. (3:2)</span>
          </div>
          <div class="bg-gray-900/5 p-2 rounded-xl border border-gray-200 flex items-center justify-center overflow-hidden">
            <canvas id="vinyl-canvas" class="w-full max-h-60 rounded shadow-sm object-contain bg-white"></canvas>
          </div>
        </div>

        <!-- Customization Controls -->
        <div class="space-y-2.5 text-xs">
          <!-- Preset Size Selection -->
          <!-- Preset Size Selection (Only 2 Official Master Templates) -->
          <div>
            <label class="block font-medium mb-1 text-gray-700">สัดส่วนขนาดป้าย:</label>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="setVinylPreset('200x160')" id="btn-preset-200x160" class="py-2 px-2.5 rounded-xl border font-bold text-xs text-center transition-all bg-[#990000] text-white border-[#990000] shadow-xs active:scale-95">
                🔥 200 x 160 ซม.<br><span class="text-[10px] font-normal opacity-90">ป้ายขายด่วนใหญ่ (5:4 สไตล์บัว)</span>
              </button>
              <button type="button" onclick="setVinylPreset('43x49')" id="btn-preset-43x49" class="py-2 px-2.5 rounded-xl border font-medium text-xs text-center transition-all bg-white text-gray-700 border-gray-200 hover:bg-gray-50 active:scale-95">
                🏷️ 43 x 49 ซม.<br><span class="text-[10px] font-normal text-gray-400">ป้ายไซส์ S ส่งร้าน (ติดเสา/รั้ว)</span>
              </button>
            </div>
          </div>

          <!-- Section 1: Inputs for 200x160 cm (ป้ายขายด่วนใหญ่) -->
          <div id="vinyl-section-200x160" class="space-y-2">
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-medium mb-1 text-gray-700">ข้อความพาดหัว (Horsale):</label>
                <select id="vinyl-headline" onchange="renderVinylCanvas()" class="w-full border rounded-lg p-1.5 text-xs bg-gray-50 font-bold text-[#990000]">
                  <option value="ขายด่วน">ขายด่วน (Siwasup Master)</option>
                  <option value="ขายบ้านรีโนเวท">ขายบ้านรีโนเวท</option>
                  <option value="บ้านหลุดจำนอง / NPA">บ้านหลุดจำนอง / NPA</option>
                  <option value="ขาย / ให้เช่า">ขาย / ให้เช่า</option>
                </select>
              </div>
              <div>
                <label class="block font-medium mb-1 text-gray-700">แถบเว็บ/ไลน์ (Job_Discription):</label>
                <input type="text" id="vinyl-subtitle" value="www.siwasup.com ซื้อ ขาย บ้าน ที่ดิน ทำการตลาดฟรี  @siwasup" oninput="renderVinylCanvas()" 
                       class="w-full border rounded-lg p-1.5 text-xs outline-none focus:ring-1 focus:ring-red-700">
              </div>
            </div>
            <!-- Ticker_AgentInfo -->
            <div>
              <label class="block font-medium mb-1 text-gray-700">ข้อมูลตัวแทนประจำป้าย (Ticker_AgentInfo):</label>
              <input type="text" id="vinyl-agent-info" value="" placeholder="ติดต่อ: ชื่อตัวแทน (โซนพื้นที่) LINE ID: ..." oninput="renderVinylCanvas()" 
                     class="w-full border rounded-lg p-1.5 text-xs font-medium text-red-700 outline-none focus:ring-1 focus:ring-red-700 bg-red-50/30 border-red-200">
            </div>
          </div>

          <!-- Section 2: Inputs for 43x49 cm (ป้ายไซส์ S ส่งร้าน/ติดเสา) -->
          <div id="vinyl-section-43x49" class="hidden space-y-2">
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-medium mb-1 text-gray-700">ประเภททรัพย์ (Ticker_Asset):</label>
                <input type="text" id="vinyl-asset" value="บ้านเดี่ยวพร้อมอยู่" oninput="renderVinylCanvas()" 
                       placeholder="เช่น บ้านเดี่ยวพร้อมอยู่, ทาวน์โฮม 2 ชั้น"
                       class="w-full border rounded-lg p-1.5 text-xs font-bold text-[#8A6A1F] outline-none focus:ring-1 focus:ring-amber-600 bg-amber-50/20">
              </div>
              <div>
                <label class="block font-medium mb-1 text-gray-700">ราคาขาย (Ticker_Price):</label>
                <input type="text" id="vinyl-price" value="฿ 2,500,000" oninput="renderVinylCanvas()" 
                       placeholder="เช่น ฿ 2,500,000"
                       class="w-full border rounded-lg p-1.5 text-xs font-bold text-red-700 outline-none focus:ring-1 focus:ring-red-700 bg-red-50/20">
              </div>
            </div>
            <div>
              <label class="block font-medium mb-1 text-gray-700">รายละเอียดจุดเด่น (Ticker_Detail):</label>
              <input type="text" id="vinyl-detail" value="2 ห้องนอน 2 ห้องน้ำ ทำเลรามคำแหง" oninput="renderVinylCanvas()" 
                     placeholder="เช่น 3 ห้องนอน ทำเลพุทธมณฑลสาย 2"
                     class="w-full border rounded-lg p-1.5 text-xs font-medium text-gray-900 outline-none focus:ring-1 focus:ring-gray-700">
            </div>
          </div>

          <!-- Common Section: Agent Selection Autocomplete (125 Agents: S02-S126) -->
          <div class="relative">
            <div class="flex justify-between items-center mb-1">
              <label class="block font-medium text-gray-700">รหัสตัวแทนผู้ดูแลป้าย (ดึงเบอร์ & LINE อัตโนมัติ):</label>
              <span id="vinyl-agent-tier-tag" class="text-[9.5px] text-amber-800 font-bold bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                +5 แต้มเมื่อโหลด
              </span>
            </div>
            <div class="relative">
              <input type="text" id="vinyl-agent-search" value="S90" 
                     placeholder="พิมพ์รหัส S02-S126 หรือชื่อเล่น..."
                     oninput="handleVinylAgentAutocomplete(this.value)"
                     onfocus="handleVinylAgentAutocomplete(this.value)"
                     autocomplete="off"
                     class="w-full border rounded-lg p-1.5 pl-7 pr-6 text-xs bg-amber-50/40 font-bold text-gray-900 outline-none focus:ring-1 focus:ring-amber-500 border-amber-200">
              <span class="absolute left-2 top-2 text-gray-400">
                <i data-lucide="user-check" class="w-3.5 h-3.5 text-amber-600"></i>
              </span>
              <button type="button" onclick="clearVinylAgentSearch()" class="absolute right-2 top-1.5 text-gray-400 hover:text-gray-600 text-xs font-bold">&times;</button>
            </div>
            <!-- Autocomplete Dropdown List -->
            <div id="vinyl-agent-autocomplete-dropdown" class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-40 overflow-y-auto no-scrollbar py-1"></div>
          </div>

          <!-- Contact Info (Two Phones for GraphicAdsForm parity) -->
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-medium mb-1 text-gray-700">เบอร์โทร 1 (Ticker_NumberA): <span class="text-red-500">*</span></label>
              <input type="tel" id="vinyl-phone" value="094-462-9796" oninput="renderVinylCanvas()" 
                     class="w-full border rounded-lg p-1.5 text-xs font-bold text-gray-900 outline-none focus:ring-1 focus:ring-red-700">
            </div>
            <div>
              <label class="block font-medium mb-1 text-gray-700">เบอร์โทร 2 (Ticker_NumberB):</label>
              <input type="tel" id="vinyl-phone-b" value="096-129-2459" oninput="renderVinylCanvas()" 
                     class="w-full border rounded-lg p-1.5 text-xs font-bold text-gray-900 outline-none focus:ring-1 focus:ring-red-700">
            </div>
          </div>

          <!-- Smart Auto-Fit & Font Weight Controls -->
          <div class="flex flex-wrap items-center justify-between gap-2 p-2 bg-amber-50/50 rounded-lg border border-amber-200/80">
            <label class="flex items-center gap-1.5 cursor-pointer text-gray-800 font-bold text-[11px]">
              <input type="checkbox" id="vinyl-auto-expand" checked onchange="renderVinylCanvas()" class="rounded text-[#990000] focus:ring-red-600">
              <span>✨ Auto-Fit ขยายเต็มกรอบอัตโนมัติ</span>
            </label>
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] text-gray-600 font-medium">ความหนา:</span>
              <select id="vinyl-weight-mode" onchange="renderVinylCanvas()" class="border border-amber-300 rounded-md py-0.5 px-1.5 text-[11px] bg-white font-bold text-gray-800 outline-none focus:ring-1 focus:ring-amber-600">
                <option value="heavy" selected>หนาคมชัด (แนะนำ)</option>
                <option value="ultra">หนาพิเศษ (Ultra Bold)</option>
                <option value="normal">มาตรฐาน (Normal)</option>
              </select>
            </div>
          </div>

          <!-- Download Action Buttons (CTA Hierarchy: Primary Burgundy + Secondary Obsidian Outline) -->
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onclick="downloadVinylPDF()" class="bg-[#8B0000] hover:bg-[#6B0000] text-white font-bold py-2.5 px-2 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all border border-[#8B0000]">
              <span class="icon-circle w-4 h-4"><i data-lucide="download" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
              <span>โหลด PDF ส่งโรงพิมพ์</span>
            </button>
            <button type="button" onclick="downloadVinylJPG()" class="bg-transparent hover:bg-neutral-100 text-neutral-900 border border-neutral-900 font-bold py-2.5 px-2 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all">
              <span class="icon-circle w-4 h-4"><i data-lucide="image" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
              <span>โหลดรูป HD ส่ง LINE</span>
            </button>
          </div>
          <!-- Field Proof GPS Submission Link Button -->
          <button type="button" onclick="openVinylProofModal(activeVinylProperty ? activeVinylProperty.id : null)" class="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold py-2 px-3 rounded-xl text-xs shadow-2xs flex items-center justify-center gap-1.5 transition-all active:scale-95">
            <span class="icon-circle w-4 h-4 bg-emerald-600 text-white"><i data-lucide="camera" class="w-2.5 h-2.5 stroke-[1.5]"></i></span>
            <span>ผูกป้ายเสร็จแล้ว? ถ่ายรูปเช็คอิน GPS รับ +15 แต้ม</span>
          </button>
          <p class="text-[10px] text-center text-gray-400">PDF ถูกตั้งค่าขนาดและสเกลจริง (1:1) สำหรับเครื่องพิมพ์อิงค์เจ็ทไวนิล</p>
        </div>
      </div>
    </div>

    <!-- Refactored 3-Zone & Tab Property Detail Modal (Digital Luxury) -->
    <div 
      id="property-detail-modal" 
      onclick="if(event.target === this) closePropertyDetailModal()" 
      class="fixed inset-0 z-[9999] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center px-3 pt-8 pb-5 sm:p-6 hidden modal-backdrop"
    >
      <div class="relative w-full max-w-2xl max-h-[86dvh] sm:max-h-[90dvh] bg-white rounded-3xl shadow-2xl border border-neutral-200/80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        <!-- Fixed Top Bar: Badges + Copy Code + Close -->
        <div class="px-4 py-3 border-b border-neutral-100 bg-[#FAF8F5]/90 backdrop-blur-md flex items-center justify-between gap-2 shrink-0 z-30">
          <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <span id="detail-category-badge" class="capsule-bokeh text-[11px] font-semibold px-2.5 py-0.5 shrink-0">ทาวน์โฮม</span>
            <span id="detail-bank-badge" class="shrink-0"></span>
            <button 
              type="button" 
              id="detail-code-btn"
              onclick="copyDetailAssetCode()" 
              title="คลิกเพื่อคัดลอกรหัสทรัพย์"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-neutral-200 hover:border-[#C2A460] text-[11px] text-neutral-600 font-mono transition cursor-pointer active:scale-95 min-h-[28px]"
            >
              <span id="detail-code">รหัส: -</span>
              <i data-lucide="copy" class="w-3 h-3 text-neutral-400"></i>
            </button>
          </div>
          <button 
            type="button"
            onclick="closePropertyDetailModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white flex items-center justify-center transition-all shadow-sm active:scale-90 shrink-0 cursor-pointer"
          >
            <i data-lucide="x" class="w-5 h-5 stroke-[2.5]"></i>
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar" style="touch-action: pan-y !important; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;">
          
          <!-- ZONE 1: PUBLIC / HEADER LAYER (All Roles) -->
          <div id="detail-zone-public-header" class="space-y-3.5">
            <!-- Image Carousel + Thumbnail Strip -->
            <section id="detail-carousel-region" aria-roledescription="carousel" aria-label="ภาพถ่ายทรัพย์สิน" class="space-y-2">
              <div class="relative aspect-[16/10] bg-neutral-100 rounded-2xl overflow-hidden shadow-inner group">
                <div id="detail-carousel-controls" class="absolute inset-0 z-20 flex items-center justify-between px-2.5 pointer-events-none hidden">
                  <button 
                    type="button" 
                    id="detail-prev-btn"
                    onclick="stepDetailCarousel(-1)" 
                    aria-label="ภาพก่อนหน้า"
                    style="pointer-events: auto; touch-action: manipulation;"
                    class="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-neutral-900/70 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center shadow-md border border-white/25 transition-all active:scale-95 cursor-pointer"
                  >
                    <i data-lucide="chevron-left" class="w-5 h-5 stroke-[2.5]"></i>
                  </button>
                  <button 
                    type="button" 
                    id="detail-next-btn"
                    onclick="stepDetailCarousel(1)" 
                    aria-label="ภาพถัดไป"
                    style="pointer-events: auto; touch-action: manipulation;"
                    class="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-neutral-900/70 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center shadow-md border border-white/25 transition-all active:scale-95 cursor-pointer"
                  >
                    <i data-lucide="chevron-right" class="w-5 h-5 stroke-[2.5]"></i>
                  </button>
                </div>

                <div 
                  id="detail-carousel-track" 
                  tabindex="0" 
                  role="group" 
                  aria-label="รายการภาพถ่าย" 
                  class="w-full h-full flex overflow-x-auto snap-x snap-mandatory"
                  style="scroll-snap-type: x mandatory; touch-action: manipulation; scrollbar-width: none; -ms-overflow-style: none;"
                >
                  <div role="group" aria-roledescription="slide" aria-label="1 of 1" class="w-full h-full shrink-0 snap-center relative" style="flex: 0 0 100%; scroll-snap-align: center;">
                    <img id="detail-main-img" src="" alt="" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600';" class="w-full h-full object-cover">
                  </div>
                </div>

                <div class="absolute bottom-2.5 left-2.5 z-20 pointer-events-none">
                  <span id="detail-status-pill" class="bg-[#8B0000] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-sm">New</span>
                </div>
                <div class="absolute bottom-2.5 right-2.5 z-20 pointer-events-none">
                  <span id="detail-photo-counter" class="bg-neutral-900/75 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-sm border border-white/20 inline-flex items-center gap-1.5"><i data-lucide="camera" class="w-3.5 h-3.5 stroke-[2] text-current shrink-0"></i><span>1 / 1 ภาพ</span></span>
                </div>
              </div>

              <p id="detail-carousel-status" class="sr-only" role="status" aria-live="polite"></p>
              <nav id="detail-thumbs-row" aria-label="เลือกรูปภาพทรัพย์สิน" class="flex gap-2 overflow-x-auto py-1 px-0.5 custom-scrollbar" style="scroll-snap-type: x mandatory; touch-action: manipulation;"></nav>
            </section>

            <!-- Title & Location -->
            <div class="space-y-1">
              <div id="detail-project-pill" class="hidden inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-[#C2A460]/40 text-[#8A6A1F] text-[11px] font-bold">
                <i data-lucide="building-2" class="w-3 h-3"></i>
                <span id="detail-project-name">-</span>
              </div>
              <h2 id="detail-title" class="font-bold text-neutral-900 text-base sm:text-lg leading-snug"></h2>
              <div class="flex items-center gap-1.5 text-xs text-neutral-500">
                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-[#8B0000] shrink-0"></i>
                <span id="detail-location">กรุงเทพฯ และปริมณฑล</span>
              </div>
            </div>

            <!-- Hero Price Card (2-Row Clean Layout) -->
            <div class="p-3.5 rounded-2xl bg-gradient-to-r from-[#FAF8F5] to-amber-50/60 border border-[#C2A460]/40 space-y-2.5">
              <!-- Row 1: Main Price + Promo Badge + End Date -->
              <div id="detail-price-wrapper" class="space-y-1">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[11px] font-medium text-neutral-500">ราคาก่อนต่อรอง</span>
                    <span id="detail-promo-badge" class="hidden px-1.5 py-0.5 rounded bg-[#990000] text-white text-[10px] font-extrabold leading-none">ราคาพิเศษ</span>
                  </div>
                  <span id="detail-promo-end" class="hidden text-[10px] font-semibold text-amber-800"></span>
                </div>
                <div class="flex items-baseline gap-2 flex-wrap">
                  <span id="detail-price" class="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight leading-none whitespace-nowrap">฿3,410,000</span>
                  <span id="detail-original-price" class="hidden text-xs font-medium text-neutral-400 line-through whitespace-nowrap"></span>
                </div>
              </div>
              <!-- Row 2: Deposit (Left) & Monthly Installment (Right) -->
              <div class="pt-2 border-t border-[#C2A460]/30 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                <div class="flex items-center gap-1.5 whitespace-nowrap">
                  <span class="text-neutral-500">หลักประกันต่อรอง:</span>
                  <span id="detail-deposit" class="font-bold text-[#8A6A1F]">฿50,000</span>
                </div>
                <div class="flex items-center gap-1 text-neutral-600 whitespace-nowrap">
                  <i data-lucide="calculator" class="w-3.5 h-3.5 text-neutral-400 shrink-0"></i>
                  <span>ผ่อนประมาณ:</span>
                  <span id="detail-installment" class="font-bold text-neutral-900">~12,000 บ./ด.</span>
                </div>
              </div>
            </div>

            <!-- Clean Quick Specs Grid (ซ่อนช่องที่ว่าง/0/ตามมาตรฐานอัตโนมัติ) -->
            <div id="detail-quick-specs-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div id="detail-spec-box-size" class="flex items-center gap-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-neutral-200/70">
                <div class="w-7 h-7 rounded-full bg-white shadow-2xs flex items-center justify-center text-neutral-500 border border-neutral-200/50 shrink-0">
                  <i data-lucide="grid" class="w-3.5 h-3.5"></i>
                </div>
                <div class="min-w-0">
                  <div class="text-[10px] text-neutral-400">เนื้อที่ดิน</div>
                  <div id="detail-size" class="font-bold text-neutral-800 truncate">-</div>
                </div>
              </div>
              <div id="detail-spec-box-usable" class="flex items-center gap-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-neutral-200/70">
                <div class="w-7 h-7 rounded-full bg-white shadow-2xs flex items-center justify-center text-neutral-500 border border-neutral-200/50 shrink-0">
                  <i data-lucide="home" class="w-3.5 h-3.5"></i>
                </div>
                <div class="min-w-0">
                  <div class="text-[10px] text-neutral-400">พื้นที่/อาคาร</div>
                  <div id="detail-usable" class="font-bold text-neutral-800 truncate">-</div>
                </div>
              </div>
              <div id="detail-spec-box-bedrooms" class="flex items-center gap-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-neutral-200/70">
                <div class="w-7 h-7 rounded-full bg-white shadow-2xs flex items-center justify-center text-neutral-500 border border-neutral-200/50 shrink-0">
                  <i data-lucide="bed-double" class="w-3.5 h-3.5"></i>
                </div>
                <div class="min-w-0">
                  <div class="text-[10px] text-neutral-400">ห้องนอน</div>
                  <div id="detail-bedrooms" class="font-bold text-neutral-800 truncate">-</div>
                </div>
              </div>
              <div id="detail-spec-box-bathrooms" class="flex items-center gap-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-neutral-200/70">
                <div class="w-7 h-7 rounded-full bg-white shadow-2xs flex items-center justify-center text-neutral-500 border border-neutral-200/50 shrink-0">
                  <i data-lucide="bath" class="w-3.5 h-3.5"></i>
                </div>
                <div class="min-w-0">
                  <div class="text-[10px] text-neutral-400">ห้องน้ำ</div>
                  <div id="detail-bathrooms" class="font-bold text-neutral-800 truncate">-</div>
                </div>
              </div>
            </div>
          </div>

          <!-- TAB SWITCHER (แสดงเฉพาะ Agent / Admin; โหมดลูกค้าซ่อนแถบนี้แล้วแสดง Tab 1 ทันที) -->
          <div id="detail-modal-tab-bar" class="hidden p-1 bg-neutral-100 rounded-xl border border-neutral-200/70 gap-1">
            <button 
              type="button" 
              id="detail-tab-btn-info" 
              onclick="switchDetailModalTab('info')" 
              class="flex-1 min-h-[40px] px-3 py-2 text-xs sm:text-sm font-bold rounded-lg bg-white text-neutral-900 shadow-xs transition cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <i data-lucide="map-pin" class="w-4 h-4 stroke-[1.75] text-current shrink-0"></i>
              <span>ข้อมูลทรัพย์ & ทำเล</span>
            </button>
            <button 
              type="button" 
              id="detail-tab-btn-workspace" 
              onclick="switchDetailModalTab('workspace')" 
              class="flex-1 min-h-[40px] px-3 py-2 text-xs sm:text-sm font-bold rounded-lg text-neutral-500 hover:text-neutral-800 transition cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <i data-lucide="wrench" class="w-4 h-4 stroke-[1.75] text-current shrink-0"></i>
              <span>เครื่องมือ Agent & Admin</span>
            </button>
          </div>

          <!-- TAB 1: ข้อมูลทรัพย์ & ทำเล (Public / All Roles) -->
          <div id="detail-tab-info" class="space-y-3">
            <!-- Deep Property Specs -->
            <div id="detail-deep-specs-box" class="hidden bg-white border border-neutral-200/80 rounded-2xl p-3.5 space-y-2 shadow-2xs">
              <div class="flex items-center justify-between border-b border-neutral-100 pb-1.5">
                <span class="text-[11px] font-bold text-neutral-800 flex items-center gap-1.5">
                  <i data-lucide="clipboard-list" class="w-3.5 h-3.5 text-[#8B0000]"></i>
                  <span>ข้อมูลจำเพาะ & เอกสารสิทธิ์</span>
                </span>
                <span class="text-[10px] font-semibold text-[#8A6A1F] bg-amber-50 px-2 py-0.5 rounded-full border border-[#C2A460]/30">✓ ข้อมูลตรวจสอบแล้ว</span>
              </div>
              <div id="detail-deep-specs-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs"></div>
            </div>

            <!-- Description -->
            <div class="bg-[#FAF8F5]/70 border border-neutral-200/70 p-3.5 rounded-2xl space-y-1.5">
              <div class="text-[11px] font-bold text-neutral-700 flex items-center gap-1.5">
                <i data-lucide="file-text" class="w-3.5 h-3.5 text-neutral-400"></i>
                <span>รายละเอียดทรัพย์สิน & ทำเลใกล้เคียง</span>
              </div>
              <p id="detail-desc" class="text-xs text-neutral-600 leading-relaxed whitespace-pre-line"></p>
            </div>

            <!-- สัญญาจะซื้อจะขาย (Public / All Roles) -->
            <div id="detail-contract-box" class="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#C2A460]/35 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                  <i data-lucide="file-check-2" class="w-4 h-4 text-[#8B0000] shrink-0"></i>
                  <span class="truncate">สัญญาจะซื้อจะขายอสังหาริมทรัพย์</span>
                </div>
                <div class="text-[11px] text-neutral-500 mt-0.5">ดึงราคาและข้อมูลอัตโนมัติ สั่งพิมพ์หรือบันทึก PDF ได้ทันที</div>
              </div>
              <a id="detail-contract-link" href="#" target="_blank" class="shrink-0 min-h-[38px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold flex items-center gap-1.5 transition active:scale-95">
                <i data-lucide="printer" class="w-3.5 h-3.5 text-[#E5C985]"></i>
                <span>เปิดสัญญา</span>
              </a>
            </div>

            <!-- Inline Agent Profile Card (Shown in Client Mode) -->
            <div id="detail-agent-card" class="hidden rounded-2xl bg-[#FAF9F6] border border-[#C2A460]/40 p-3.5 shadow-sm space-y-2.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-semibold text-neutral-500 uppercase tracking-wider text-[10px]">ผู้ดูแลการเข้าชม & เสนอราคา</span>
                <span id="detail-card-cert-id" class="font-mono font-bold text-neutral-800 bg-white px-2 py-0.5 rounded border border-neutral-200 text-[10px]">ID: SW000</span>
              </div>
              <div class="flex items-center gap-3">
                <div class="relative shrink-0">
                  <img id="detail-card-agent-avatar" src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80" alt="Agent" class="w-12 h-12 rounded-full object-cover border-2 border-[#C2A460] shadow-sm">
                  <div class="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C2A460] text-neutral-900 flex items-center justify-center border border-white" title="Verified Partner">
                    <i data-lucide="check" class="w-2.5 h-2.5 stroke-[3]"></i>
                  </div>
                </div>
                <div class="min-w-0 flex-1">
                  <h3 id="detail-card-agent-name" class="text-sm font-bold text-neutral-900 truncate">ทีมผู้ดูแลทรัพย์ ศิวาทรัพย์</h3>
                  <div id="detail-card-title-badge" class="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-neutral-900 text-[#C2A460]">
                    <i data-lucide="award" class="w-3 h-3"></i>
                    <span id="detail-card-agent-title">Siwasup Official Asset Desk</span>
                  </div>
                  <p class="text-[10px] text-neutral-500 mt-1 leading-snug">ตัวแทนรับรองโดย ศิวาทรัพย์ แอสเซท • ประสานงานเปิดบ้านและยื่นสินเชื่อครบวงจร</p>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button type="button" onclick="contactViaLine('booking', document.getElementById('detail-title').textContent)" class="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer">
                  <i data-lucide="calendar-check" class="w-4 h-4 text-[#C2A460] shrink-0"></i>
                  <span id="detail-card-btn-text" class="truncate">นัดหมายเข้าชมบ้านหลังนี้กับ ทีมศิวาทรัพย์</span>
                </button>
                <a id="detail-card-btn-profile" href="agent_profile.html?code=SW000&mode=client" target="_blank" rel="noopener noreferrer" class="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-white hover:bg-[#FAF8F5] text-neutral-800 border border-[#C2A460]/60 text-xs font-semibold flex items-center justify-center gap-2 transition shadow-2xs cursor-pointer">
                  <i data-lucide="id-card" class="w-4 h-4 text-[#8C6D23] shrink-0"></i>
                  <span>เปิดดูนามบัตรตัวแทนทางการ</span>
                </a>
              </div>
            </div>
          </div>

          <!-- TAB 2: เครื่องมือ Agent & Admin (ซ่อนจาก Client Mode) -->
          <div id="detail-tab-workspace" class="hidden space-y-3.5">
            
            <!-- ZONE 2: AGENT LAYER -->
            <div id="detail-workspace-agent-zone" class="space-y-3">
              <!-- Commission Engine Bridge (Mounted dynamically by commission_audit_ui.js) -->
              <div id="detail-commission-bridge" class="hidden"></div>

              <!-- Role-Based Bank Offer Documents (Primary + Collapsed Others) -->
              <div id="detail-documents-section" class="bg-white border border-neutral-200/80 p-3.5 rounded-2xl space-y-2.5 text-xs">
                <!-- Populated dynamically by renderPropertyDocumentDownloads(prop) -->
              </div>

              <!-- Agent Quick Tools -->
              <div id="detail-agent-actions-row" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button id="detail-btn-vinyl" type="button" class="w-full min-h-[40px] bg-[#FAF8F5] hover:bg-[#F2EDE4] text-[#8C6D23] font-bold py-2 px-3 rounded-xl border border-[#E8DFD1] text-xs shadow-2xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer">
                  <i data-lucide="printer" class="w-3.5 h-3.5 text-[#C2A460]"></i>
                  <span>พิมพ์ป้ายไวนิล (Auto PDF)</span>
                </button>
                <button id="detail-btn-npa-key" type="button" class="w-full min-h-[40px] bg-white hover:bg-neutral-50 text-neutral-800 font-bold py-2 px-3 rounded-xl border border-neutral-200 text-xs shadow-2xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer">
                  <i data-lucide="key" class="w-3.5 h-3.5 text-neutral-600"></i>
                  <span>เบิกกุญแจ NPA & Messenger (พี่ลิลลี่)</span>
                </button>
              </div>
            </div>

            <!-- ZONE 3: ADMIN ONLY LAYER -->
            <div id="detail-admin-actions-row" class="hidden p-3.5 rounded-2xl bg-neutral-900 text-white space-y-3 border border-[#C2A460]/40 shadow-md">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold uppercase tracking-wider text-[#E5C985] flex items-center gap-1.5">
                  <i data-lucide="shield-check" class="w-4 h-4 stroke-[1.75] text-current shrink-0"></i>
                  <span>Admin Console</span>
                </span>
                <span class="text-[11px] text-neutral-300">ผู้ดูแลคลังกุญแจ: <strong class="text-white">พี่ลิลลี่</strong></span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button id="detail-admin-btn-key" type="button" class="w-full min-h-[40px] py-2 px-3 rounded-xl bg-[#C2A460] hover:bg-[#b5954f] text-neutral-950 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer">
                  <i data-lucide="key" class="w-3.5 h-3.5"></i>
                  <span>ติดตามสถานะกุญแจ</span>
                </button>
                <button id="detail-admin-btn-appointments" type="button" class="w-full min-h-[40px] py-2 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer">
                  <i data-lucide="calendar" class="w-3.5 h-3.5 text-[#E5C985]"></i>
                  <span>คิวนัดชม (<span id="detail-admin-app-count" class="text-[#E5C985] font-black">0</span>)</span>
                </button>
                <button id="detail-admin-btn-price" type="button" class="w-full min-h-[40px] py-2 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer">
                  <i data-lucide="sliders" class="w-3.5 h-3.5 text-[#E5C985]"></i>
                  <span>แก้ราคา & Floor Cost</span>
                </button>
              </div>
            </div>

          </div>
        </div>

        <!-- 3. Sticky Bottom Action Bar (Clean & Compact) -->
        <div id="detail-actions-footer-bar" class="px-4 py-3 bg-white/95 backdrop-blur-md border-t border-neutral-200/80 space-y-2 z-20 shrink-0">
          <div class="flex items-center gap-2">
            <button id="detail-btn-offer" type="button" class="flex-1 min-h-[42px] bg-[#C2A460] hover:bg-[#A98B45] text-neutral-900 font-bold py-2.5 px-3 rounded-xl shadow-xs flex items-center justify-center gap-1.5 text-xs sm:text-sm active:scale-95 transition-all cursor-pointer">
              <i data-lucide="badge-dollar-sign" class="w-4 h-4 shrink-0"></i>
              <span id="detail-btn-offer-label" class="truncate">เสนอราคา</span>
            </button>
            <button id="detail-btn-share" type="button" class="hidden flex-1 min-h-[42px] bg-neutral-900 hover:bg-neutral-800 text-white font-bold py-2.5 px-3 rounded-xl shadow-xs flex items-center justify-center gap-1.5 text-xs sm:text-sm active:scale-95 transition-all cursor-pointer">
              <i data-lucide="share-2" class="w-4 h-4 shrink-0"></i>
              <span class="truncate">แชร์ล็อกสิทธิ์ (3-5%)</span>
            </button>
            <button id="detail-admin-btn-share" type="button" class="hidden flex-1 min-h-[42px] bg-white hover:bg-neutral-100 text-neutral-800 font-bold py-2.5 px-3 rounded-xl border border-neutral-300 shadow-2xs flex items-center justify-center gap-1.5 text-xs sm:text-sm active:scale-95 transition-all cursor-pointer">
              <i data-lucide="share-2" class="w-4 h-4 text-neutral-500 shrink-0"></i>
              <span class="truncate">แชร์ลิงก์ทรัพย์ (กลาง)</span>
            </button>
            <button type="button" onclick="closePropertyDetailModal()" class="shrink-0 min-h-[42px] px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs sm:text-sm font-bold transition cursor-pointer">
              ปิดหน้าต่าง
            </button>
          </div>
          <div id="detail-waitlist-row" class="hidden"></div>
        </div>
      </div>
    </div>

    <!-- 🏆 Agent Directory & Leaderboard Modal (125 Agents: S02-S126) -->
    <div id="agent-leaderboard-modal" onclick="if(event.target === this) closeAgentLeaderboardModal()" class="hidden modal-backdrop fixed inset-0 z-[9999] bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center px-3 pt-6 pb-6 sm:p-6">
      <div class="relative w-full max-w-2xl max-h-[84dvh] sm:max-h-[88dvh] bg-white rounded-3xl shadow-2xl border border-neutral-200/80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        <!-- 1. Fixed Header (คลีน ขาว-ดำ-ทอง พร้อมปุ่มปิดคาไว้ขนาดใหญ่ w-9 h-9) -->
        <div class="sticky top-0 z-30 px-5 py-3.5 sm:py-4 bg-white/95 backdrop-blur-md border-b border-neutral-100 flex items-center justify-between shrink-0 shadow-xs">
          <div class="flex items-center gap-3 min-w-0 pr-2">
            <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-neutral-900 text-[#D4BC8B] flex items-center justify-center text-base shadow-xs shrink-0 font-bold">
              ♛
            </div>
            <div class="min-w-0">
              <h2 class="text-sm sm:text-base font-bold text-neutral-900 tracking-tight leading-tight truncate">ทำเนียบตัวแทน & Leaderboard</h2>
              <p class="text-[10px] sm:text-xs text-neutral-400 truncate">ระบบวัดผลอัตโนมัติ 2 แทร็ก (กิจกรรม & ผลงาน) • 125 ท่าน</p>
            </div>
          </div>
          <button type="button" onclick="closeAgentLeaderboardModal()" aria-label="ปิดหน้าต่าง" class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0" title="ปิดหน้าต่าง">
            <i data-lucide="x" class="w-5 h-5 stroke-[2.5]"></i>
          </button>
        </div>

        <!-- 2. Scrollable Body (Single Scrollbar) -->
        <div class="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar" style="touch-action: pan-y !important; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;">
          
          <!-- Action Bar เก็บแต้มด่วน (Warm Champagne & Burgundy) -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button type="button" onclick="openMeetingCheckinModal()" class="py-2.5 px-4 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E5DEC9] text-neutral-800 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 shadow-2xs">
              <span class="text-[#9A7D46]">⊞</span>
              <span id="lb-btn-meeting-label">QR เช็กชื่อเข้าประชุม</span>
              <span class="px-1.5 py-0.5 rounded bg-[#C2A460]/20 text-[#8C7038] text-[10px] font-bold">+10</span>
            </button>

            <button type="button" onclick="openVinylProofModal()" class="py-2.5 px-4 rounded-xl bg-[#8B0000] hover:bg-[#730000] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer active:scale-95">
              <span>📷</span>
              <span id="lb-btn-vinyl-proof-label">ส่งภาพติดป้าย GPS</span>
              <span class="px-1.5 py-0.5 rounded bg-white/20 text-[#E5C985] text-[10px] font-bold">+15</span>
            </button>
          </div>

          <!-- 👑 Animal Intelligence Matrix Bar (3D Gold Emblem Edition) -->
          <div id="owner-animal-intelligence-bar" class="hidden bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/90 p-3.5 rounded-2xl border border-amber-500/40 space-y-2.5 shadow-md text-white">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-amber-300 flex items-center gap-1.5">
                <span class="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center text-[11px] shadow-2xs">👑</span>
                <span>SIWASUP ANIMAL MATRIX (วิเคราะห์ทีม 4 สาย)</span>
              </span>
              <button type="button" onclick="window.open('assets/characters/team_infographic.png', '_blank')" class="text-[10px] bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold px-2.5 py-0.5 rounded-full border border-amber-400/40 transition cursor-pointer flex items-center gap-1">
                <span>🖼️ ดูอินโฟกราฟิกเต็ม</span>
              </button>
            </div>

            <!-- 4 Animal Filter Tabs with 3D Gold Badges -->
            <div class="grid grid-cols-5 gap-1.5 text-[10px] font-bold">
              <button type="button" id="animal-btn-all" onclick="filterByAnimal('all')" class="p-1.5 rounded-xl border border-amber-400 bg-amber-400 text-slate-950 shadow-2xs text-center transition-all flex flex-col items-center justify-center cursor-pointer">
                <div class="text-[11px] font-black">ทั้งหมด</div>
                <div class="text-[9px] font-semibold opacity-80">125 ท่าน</div>
              </button>
              <button type="button" id="animal-btn-eagle" onclick="filterByAnimal('eagle')" class="p-1.5 rounded-xl border border-slate-700 bg-slate-800/90 text-amber-200 shadow-2xs text-center transition-all hover:border-amber-400 active:scale-95 flex flex-col items-center justify-center gap-0.5 cursor-pointer">
                <img src="assets/characters/badge_eagle.png" alt="Eagle" class="w-8 h-8 object-contain drop-shadow">
                <span>Eagle</span>
                <div class="text-[9px] text-amber-400 font-normal"><span id="animal-count-eagle">0</span> ท่าน</div>
              </button>
              <button type="button" id="animal-btn-lion" onclick="filterByAnimal('lion')" class="p-1.5 rounded-xl border border-slate-700 bg-slate-800/90 text-amber-200 shadow-2xs text-center transition-all hover:border-amber-400 active:scale-95 flex flex-col items-center justify-center gap-0.5 cursor-pointer">
                <img src="assets/characters/badge_lion.png" alt="Lion" class="w-8 h-8 object-contain drop-shadow">
                <span>Lion</span>
                <div class="text-[9px] text-amber-400 font-normal"><span id="animal-count-lion">0</span> ท่าน</div>
              </button>
              <button type="button" id="animal-btn-wolf" onclick="filterByAnimal('wolf')" class="p-1.5 rounded-xl border border-slate-700 bg-slate-800/90 text-amber-200 shadow-2xs text-center transition-all hover:border-amber-400 active:scale-95 flex flex-col items-center justify-center gap-0.5 cursor-pointer">
                <img src="assets/characters/badge_wolf.png" alt="Wolf" class="w-8 h-8 object-contain drop-shadow">
                <span>Wolf</span>
                <div class="text-[9px] text-amber-400 font-normal"><span id="animal-count-wolf">0</span> ท่าน</div>
              </button>
              <button type="button" id="animal-btn-bear" onclick="filterByAnimal('bear')" class="p-1.5 rounded-xl border border-slate-700 bg-slate-800/90 text-amber-200 shadow-2xs text-center transition-all hover:border-amber-400 active:scale-95 flex flex-col items-center justify-center gap-0.5 cursor-pointer">
                <img src="assets/characters/badge_bear.png" alt="Bear" class="w-8 h-8 object-contain drop-shadow">
                <span>Bear</span>
                <div class="text-[9px] text-amber-400 font-normal"><span id="animal-count-bear">0</span> ท่าน</div>
              </button>
            </div>

            <!-- Strategy & 3D Archetype Visual Banner -->
            <div id="animal-strategy-box" class="bg-slate-950/90 p-2.5 rounded-xl border border-amber-500/30 text-[10.5px] text-slate-200 leading-snug space-y-1.5">
              <div class="flex items-center gap-3">
                <img id="animal-strategy-img" src="assets/characters/badge_eagle.png" alt="Animal Badge" class="w-14 h-14 object-contain drop-shadow-md shrink-0 cursor-pointer hover:scale-105 transition-transform" onclick="toggleLeaderboardTurnaroundPreview()" title="คลิกเพื่อดูโมเดล 3D 4 มุมรอบตัว">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <span id="animal-strategy-title" class="font-bold text-xs text-amber-300">ตัวแทนทั้งหมด 125 ท่าน</span>

                  </div>
                  <div id="animal-strategy-desc" class="text-slate-300 text-[10px] mt-0.5">
                    คลิกเลือกเหรียญตราสัตว์ด้านบน เพื่อกรองรายชื่อตัวแทนและดูกลยุทธ์การจับคู่ทีม Co-Broker
                  </div>
                </div>
              </div>

            </div>
          </div>

          <!-- Top 3 Podium (คุมโทน Alabaster, Satin Gold และ Slate) -->
          <div id="leaderboard-podium" class="grid grid-cols-3 gap-2 sm:gap-2.5 items-end pt-2">
            <!-- Injected via JS -->
          </div>

          <!-- Filter Tracks & Search -->
          <div class="space-y-2.5 pt-1">
            <div class="flex items-center justify-between">
              <div class="inline-flex p-1 rounded-xl bg-neutral-100 border border-neutral-200/60 text-xs">
                <button id="lb-tab-total" onclick="filterLeaderboard('total')" class="px-3 py-1 rounded-lg bg-white text-neutral-900 font-semibold shadow-2xs transition-all">รวมทุกแต้ม</button>
                <button id="lb-tab-activity" onclick="filterLeaderboard('activity')" class="px-3 py-1 rounded-lg text-neutral-500 hover:text-neutral-900 font-medium transition-all">กิจกรรม</button>
                <button id="lb-tab-performance" onclick="filterLeaderboard('performance')" class="px-3 py-1 rounded-lg text-neutral-500 hover:text-neutral-900 font-medium transition-all">ผลงานขาย</button>
              </div>
              <span class="text-xs text-neutral-400">ทั้งหมด <strong id="lb-count-label" class="text-neutral-700">125</strong> ท่าน</span>
            </div>

            <!-- Search Input -->
            <div class="relative">
              <input 
                type="text" 
                id="lb-search-input" 
                oninput="searchLeaderboard(this.value)"
                placeholder="🔍 ค้นหารหัส S02-S126, ชื่อเล่น หรือชื่อจริง..." 
                class="w-full px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200/80 text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:bg-white focus:border-neutral-400 transition"
              />
            </div>
          </div>

          <!-- รายชื่อตารางคะแนน (ตัดอีโมจิละครสัตว์ออก ใช้ Single Scrollbar) -->
          <div class="border border-neutral-200/80 rounded-2xl bg-white overflow-hidden shadow-2xs">
            <div id="leaderboard-list" class="divide-y divide-neutral-100">
              <!-- Injected via JS -->
            </div>
          </div>

        </div>
      </div>
    </div>

    <!-- 🎟️ Meeting QR Check-in Modal -->
    <div id="modal-meeting-checkin" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card max-w-sm space-y-3.5 !p-4 text-center">
        <div class="flex justify-between items-center bg-white border-b border-neutral-100 pb-2.5">
          <div class="flex items-center gap-1.5">
            <span class="icon-circle w-6 h-6 bg-amber-600 text-white"><i data-lucide="calendar-check" class="w-3.5 h-3.5"></i></span>
            <h3 id="meeting-modal-title" class="font-bold text-sm text-gray-900">เช็คชื่อเข้าอบรม / ประชุมทีม</h3>
          </div>
          <button 
            type="button" 
            onclick="closeMeetingCheckinModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- QR Display for Zoom / Big Screen -->
        <div class="bg-gray-50 p-3 rounded-2xl border border-gray-200 space-y-2">
          <p class="text-[11px] text-gray-600 font-medium">ฉาย QR บนจอเพื่อให้ตัวแทนสแกนเช็คชื่ออัตโนมัติ (<span id="meeting-date-label" class="font-bold text-amber-900">รอบวันนี้</span>):</p>
          <div class="bg-white p-2 rounded-xl inline-block border border-gray-200 shadow-2xs">
            <img id="meeting-qr-img" src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=https://thenassty-cpu.github.io/siwasup-cobroker-os/?action=checkin" alt="Meeting QR" class="w-40 h-40 object-contain mx-auto">
          </div>
          <div class="text-[10px] text-emerald-700 font-bold bg-emerald-50 py-0.5 px-2 rounded-full border border-emerald-200 inline-block">
            ✓ สแกนรับ +10 แต้มกิจกรรมทันที
          </div>
        </div>

        <!-- Self Check-in Option (for agents checking in right now) -->
        <div class="space-y-2 text-left pt-1 border-t border-gray-100">
          <label class="block font-medium text-xs text-gray-700">หรือเลือกรหัสตัวแทนของคุณเพื่อเช็คชื่อ:</label>
          <div class="relative">
            <select id="meeting-agent-select" class="w-full border rounded-lg p-2 text-xs bg-white font-bold text-gray-800 outline-none focus:ring-1 focus:ring-amber-500">
              <!-- Injected via JS -->
            </select>
          </div>
          <button type="button" onclick="submitMeetingCheckin()" class="w-full bg-siwasup-gold hover:opacity-95 text-gray-950 font-bold py-2 px-3 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all">
            <i data-lucide="check-circle" class="w-3.5 h-3.5"></i>
            <span id="meeting-submit-label">ยืนยันเช็คชื่อรับ +10 แต้ม</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 📸 Vinyl Photo + GPS Proof Modal -->
    <div id="modal-vinyl-proof" class="hidden modal-backdrop !items-center px-3 pt-10 pb-6 sm:p-6">
      <div class="modal-card max-w-sm space-y-3.5 !p-4">
        <div class="sticky top-0 z-30 -mx-5 -mt-5 px-5 pt-4 pb-3 bg-white/95 backdrop-blur-md border-b border-neutral-200/80 flex items-center justify-between shrink-0 shadow-xs rounded-t-[1.5rem]">
          <div class="flex items-center gap-1.5">
            <span id="vinyl-proof-icon-badge" class="icon-circle w-6 h-6 bg-emerald-600 text-white"><i data-lucide="camera" class="w-3.5 h-3.5"></i></span>
            <div>
              <h3 id="vinyl-proof-modal-title" class="font-bold text-sm text-gray-900 leading-tight">ส่งภาพติดป้ายหน้างานจริง</h3>
              <p id="vinyl-proof-modal-subtitle" class="text-[9.5px] text-gray-500">Proof of Installation • รับทันที +15 แต้ม</p>
            </div>
          </div>
          <button 
            type="button" 
            onclick="closeVinylProofModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <form onsubmit="submitVinylProof(event)" class="space-y-2.5 text-xs">
          <!-- Agent Selection -->
          <div>
            <label id="vinyl-proof-agent-label" class="block font-medium mb-1 text-gray-700">รหัสตัวแทนผู้ติดป้าย:</label>
            <select id="proof-agent-select" class="w-full border rounded-lg p-1.5 text-xs bg-gray-50 font-bold text-gray-800 outline-none focus:ring-1 focus:ring-emerald-500">
              <!-- Injected via JS -->
            </select>
          </div>

          <!-- Property ID -->
          <div>
            <label class="block font-medium mb-1 text-gray-700">รหัสทรัพย์ที่ติดป้าย:</label>
            <input type="text" id="proof-prop-id" placeholder="เช่น 1069562 หรือชื่อโครงการ" required 
                   class="w-full border rounded-lg p-1.5 text-xs outline-none focus:ring-1 focus:ring-emerald-500">
          </div>

          <!-- GPS Location Auto-Detection -->
          <div class="bg-gray-50 p-2.5 rounded-xl border border-gray-200 space-y-1.5">
            <div class="flex justify-between items-center">
              <span class="font-medium text-gray-700 flex items-center gap-1">
                <i data-lucide="map-pin" class="w-3 h-3 text-red-600"></i>
                <span>พิกัด GPS หน้างานจริง:</span>
              </span>
              <button type="button" onclick="detectGpsLocation()" class="bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded text-[10px] font-bold shadow-2xs active:scale-95 transition-all">
                ดึงพิกัดสด
              </button>
            </div>
            <div id="proof-gps-display" class="font-mono text-[10.5px] text-gray-600 bg-white p-1.5 rounded border border-gray-200">
              กดปุ่ม "ดึงพิกัดสด" เพื่อดึงตำแหน่ง GPS
            </div>
          </div>

          <!-- Photo Upload Input -->
          <div>
            <label id="vinyl-proof-photo-label" class="block font-medium mb-1 text-gray-700">ภาพถ่ายป้ายที่ผูกหน้าบ้าน:</label>
            <input type="file" id="proof-photo-file" accept="image/*" capture="environment" 
                   class="w-full text-[11px] text-gray-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-emerald-100 file:text-emerald-800 hover:file:bg-emerald-200">
          </div>

          <button type="submit" id="vinyl-proof-submit-btn" class="w-full bg-[#8B0000] hover:bg-[#6B0000] text-white font-bold py-2.5 px-3 rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all">
            <i data-lucide="upload-cloud" class="w-3.5 h-3.5"></i>
            <span id="vinyl-proof-submit-text">ยืนยันส่งผลงานรับ +15 แต้ม</span>
          </button>
        </form>
      </div>
    </div>

    <!-- 👤 My Profile & Scorecard Modal -->
    <div 
      id="modal-my-profile" 
      onclick="if(event.target === this) closeMyProfileModal()" 
      class="hidden modal-backdrop fixed inset-0 z-[9999] bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-0 md:p-6"
    >
      <div class="modal-card relative w-full md:max-w-md h-[100dvh] md:h-auto max-h-[100dvh] md:max-h-[94dvh] bg-white rounded-none md:rounded-3xl shadow-2xl border-0 md:border border-neutral-200/80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 !p-0">
        
        <!-- 1. Sticky Header with Pinned Luxury Close Button ("คาไว้" ตลอดเวลา & ใหญ่เท่ากันกับอันอื่น) -->
        <div class="sticky top-0 z-30 px-4 sm:px-5 py-2.5 bg-white/95 backdrop-blur-md border-b border-neutral-100 flex items-center justify-between shrink-0 shadow-xs">
          <div class="flex items-center gap-2.5 min-w-0 pr-2">
            <span class="icon-circle w-8 h-8 rounded-xl bg-[#990000] text-[#E5CF94] shadow-xs shrink-0 flex items-center justify-center">
              <i data-lucide="user-check" class="w-4 h-4 stroke-[1.75]"></i>
            </span>
            <div class="min-w-0">
              <h3 class="font-bold text-sm sm:text-base text-gray-900 leading-tight truncate">โปรไฟล์ตัวแทน & กระเป๋าคะแนน</h3>
              <p class="text-[10px] text-gray-500 truncate">Siwasup Co-Broker Agent Scorecard</p>
            </div>
          </div>
          
          <!-- ปุ่มปิดหรูแบบลอยคาไว้ (ขนาดใหญ่มาตรฐาน w-9 h-9 เท่ากับป๊อปอัปอื่น) -->
          <button 
            type="button" 
            onclick="closeMyProfileModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
            title="ปิดหน้าต่าง"
          >
            <i data-lucide="x" class="w-5 h-5 stroke-[2.5]"></i>
          </button>
        </div>

        <!-- 2. Scrollable Body (เลื่อนดูข้อมูลได้ โดยที่หัวและปุ่มปิดยังคาอยู่ด้านบนเสมอ) -->
        <div class="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 custom-scrollbar">
          <!-- Identity Switcher Dropdown (Hidden in Production OS) -->
          <div id="profile-agent-switcher-container" class="hidden bg-gray-50 p-2 rounded-xl border border-gray-200 items-center justify-between text-xs">
            <label class="text-[11px] font-medium text-gray-600 flex items-center gap-1 shrink-0">
              <i data-lucide="users" class="w-3.5 h-3.5 text-gray-500"></i>
              <span>สลับตัวแทน:</span>
            </label>
            <select id="profile-agent-switcher" onchange="switchMyAgentProfile(this.value)" class="border border-gray-200 rounded-lg p-1 text-xs bg-white font-bold text-gray-800 outline-none focus:ring-1 focus:ring-amber-500 ml-2 flex-1">
              <!-- Injected via JS -->
            </select>
          </div>

          <!-- 3-Tab Segmented Switcher -->
          <div id="profile-modal-tabs-bar" class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-bold">
            <button type="button" data-ptab="profile" onclick="window.switchProfileModalTab('profile')" class="ptab-btn py-1.5 rounded-lg bg-[#990000] text-white shadow-xs transition cursor-pointer">โปรไฟล์</button>
            <button type="button" data-ptab="docs" onclick="window.switchProfileModalTab('docs')" class="ptab-btn py-1.5 rounded-lg text-slate-600 hover:text-slate-900 transition cursor-pointer">เอกสาร</button>
            <button type="button" data-ptab="score" onclick="window.switchProfileModalTab('score')" class="ptab-btn py-1.5 rounded-lg text-slate-600 hover:text-slate-900 transition cursor-pointer">คะแนน</button>
          </div>

          <div id="profile-tab-profile" class="space-y-2.5">
          <!-- Profile Hero Card (Vertical Full-Bleed Digital Business Card) -->
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="relative h-40 sm:h-44 bg-gradient-to-br from-slate-900 via-[#2a0a0a] to-slate-950 overflow-hidden">
              <img id="profile-3d-badge-img" src="assets/siwasup_logo.png" alt="Agent Photo" class="w-full h-full object-cover object-top">
              <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>
              <button id="btn-profile-change-photo" type="button" onclick="document.getElementById('my-profile-photo-file-input')?.click()" class="absolute top-3 right-3 px-2.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-sm border border-white/20 cursor-pointer transition active:scale-95">
                <i data-lucide="camera" class="w-3.5 h-3.5"></i>
                <span>เปลี่ยนรูป</span>
              </button>
              <input type="file" id="my-profile-photo-file-input" accept="image/*" class="hidden" onchange="if(typeof handleMyProfilePhotoUpload==='function') handleMyProfilePhotoUpload(this)">
              <div class="absolute bottom-0 left-0 right-0 p-3 text-white">
                <div class="flex items-center gap-2 flex-wrap">
                  <span id="profile-code" class="px-2 py-0.5 rounded-md bg-[#C2A460] text-slate-950 font-mono font-extrabold text-[11px]">SW000</span>
                  <span id="profile-tier-badge" class="inline-flex items-center gap-1 text-emerald-300 text-xs font-semibold">✓ Verified Partner</span>
                </div>
                <div id="profile-nickname" class="text-xl font-extrabold tracking-tight leading-snug mt-1.5 truncate">Siwasup Official Center</div>
                <div id="profile-fullname" class="text-xs text-[#E5CF94] font-medium truncate">ศูนย์บริการส่วนกลาง ศิวาทรัพย์</div>
              </div>
            </div>

            <div class="p-3 space-y-2.5">
              <!-- Specialty Pills -->
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-full bg-red-50 text-[#990000] border border-red-100 text-[11px] font-bold">NPA Specialist</span>
                <span class="px-2.5 py-0.5 rounded-full bg-red-50 text-[#990000] border border-red-100 text-[11px] font-bold">Consignment Partner</span>
              </div>

              <!-- 3-Row Contact & Zone List Card -->
              <div class="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs bg-white">
                <div class="flex items-center gap-2.5 px-3 py-1.5">
                  <i data-lucide="globe" class="w-4 h-4 text-[#990000] shrink-0"></i>
                  <span id="profile-farming-zone-label" class="flex-1 min-w-0 text-slate-700 font-medium leading-snug" style="word-break: keep-all; overflow-wrap: break-word;">ทุกพื้นที่ / ทั่วประเทศ</span>
                  <button id="btn-profile-set-zone" type="button" onclick="if(window.SiwasupFarmingZone){window.SiwasupFarmingZone.openModal(()=>{if(typeof renderMyProfile==='function')renderMyProfile();if(typeof renderProperties==='function')renderProperties();});}" class="text-[#990000] font-bold shrink-0 cursor-pointer hover:underline">ตั้งค่าโซน</button>
                </div>
                <div class="flex items-center gap-2.5 px-3 py-1.5">
                  <i data-lucide="phone" class="w-4 h-4 text-slate-400 shrink-0"></i>
                  <span id="profile-phone" class="flex-1 font-semibold text-slate-800">06-2396-5161</span>
                  <a id="profile-phone-link" href="tel:0623965161" class="text-[#990000] font-bold shrink-0 hover:underline">โทรเลย</a>
                </div>
                <div class="flex items-center gap-2.5 px-3 py-1.5">
                  <i data-lucide="message-circle" class="w-4 h-4 text-emerald-500 shrink-0"></i>
                  <span id="profile-line" class="flex-1 font-semibold text-slate-800">@siwasup</span>
                  <a id="profile-line-link" href="https://line.me/R/ti/p/@siwasup" target="_blank" rel="noopener" class="text-emerald-600 font-bold shrink-0 hover:underline">แชท LINE</a>
                </div>
                <span id="profile-start-date" class="hidden"></span>
              </div>

              <!-- Agent-Only 3-Column Stats Strip -->
              <div id="profile-agent-stats-strip" class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                <div>
                  <div class="text-[11px] text-slate-500 font-medium">คะแนนรวม</div>
                  <div class="text-base font-extrabold text-slate-900 mt-0.5"><span class="text-[#C2A460]">★</span> <span id="profile-card-total-pts">0</span></div>
                </div>
                <div>
                  <div class="text-[11px] text-slate-500 font-medium">กิจกรรม</div>
                  <div id="profile-card-act-pts" class="text-base font-extrabold text-slate-900 mt-0.5">0</div>
                </div>
                <div>
                  <div class="text-[11px] text-slate-500 font-medium">ผลงาน</div>
                  <div id="profile-card-perf-pts" class="text-base font-extrabold text-slate-900 mt-0.5">0</div>
                </div>
              </div>

              <!-- Agent-Only CTA Row -->
              <div id="profile-agent-cta-row" class="grid grid-cols-2 gap-2.5 pt-1">
                <button type="button" onclick="copyMyCatalogLink()" class="bg-[#990000] hover:bg-[#7A0000] text-white font-bold text-xs py-2.5 px-3 rounded-xl shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95 min-w-0">
                  <i data-lucide="share-2" class="w-4 h-4 shrink-0"></i>
                  <span id="btn-copy-catalog-text" class="truncate">คัดลอกลิงก์</span>
                </button>
                <button type="button" onclick="previewMyCatalogClientMode()" class="bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs py-2.5 px-3 rounded-xl border border-slate-200 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer min-w-0" title="เปิดดูหน้าเว็บในมุมมองของลูกค้าที่ได้รับลิงก์นี้">
                  <i data-lucide="external-link" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>ดูตัวอย่าง</span>
                </button>
              </div>

              <!-- Agent-Only Logout Row -->
              <div id="profile-agent-logout-row" class="pt-2 border-t border-slate-100">
                <button type="button" onclick="if(typeof logoutFromCatalog==='function') logoutFromCatalog()" class="w-full py-2 px-3 rounded-xl border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50 hover:border-red-200 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer">
                  <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
                  <span>ออกจากระบบ</span>
                </button>
              </div>

              <!-- Client-Only CTA Row -->
              <div id="profile-client-cta-row" class="hidden space-y-2 pt-1">
                <a id="profile-client-call-btn" href="tel:0623965161" class="w-full bg-[#990000] hover:bg-[#7A0000] text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm flex items-center justify-center gap-2 transition active:scale-95">
                  <i data-lucide="phone-call" class="w-4 h-4"></i>
                  <span>โทรปรึกษา / นัดชมทรัพย์</span>
                </a>
              </div>
            </div>
          </div>
          </div>

          <div id="profile-tab-docs" class="hidden space-y-3 bg-white rounded-2xl p-3.5 border border-amber-200/80 shadow-2xs">
            <!-- 🎯 Profile Mini-Missions (เก็บเอกสาร/ข้อมูลไว้ใช้ดึงทำสัญญาทันที) -->
            <details id="my-profile-missions-details" open class="pt-2 border-t border-amber-200/60 space-y-2">
              <summary class="flex items-center justify-between gap-2 cursor-pointer list-none select-none">
                <span class="text-[11px] font-extrabold text-slate-900">🎯 ภารกิจย่อยโปรไฟล์ (ดึงใช้ทำสัญญาทันที)</span>
                <span id="profile-mission-progress" class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">0/3 ภารกิจ</span>
              </summary>
              <div id="my-profile-missions-box" class="space-y-2 pt-1.5">
              <div class="space-y-1.5 text-[11px] bg-white/80 rounded-xl p-2.5 border border-amber-200/60">
                <div id="mission-item-1" class="flex items-center justify-between gap-2 text-slate-700"><span>⬜ 1. ยืนยันชื่อ-นามสกุลบนนามบัตร</span></div>
                <div id="mission-item-2" class="flex items-center justify-between gap-2 text-slate-700"><span>⬜ 2. ตั้งค่าโซนทำเลหลัก (Farming Zone)</span></div>
                <div id="mission-item-3" class="space-y-1.5 text-slate-700">
                  <div class="flex items-center justify-between gap-2"><span id="mission-item-3-label">⬜ 3. บัตรประชาชนของฉัน (ตัวแทน/เซลล์) — เลข 13 หลัก + รูป PDPA</span></div>
                  <div id="my-profile-idcard-editor" class="space-y-1.5">
                    <div class="flex items-center gap-1.5">
                      <input type="text" id="my-profile-idcard-input" maxlength="13" inputmode="numeric" placeholder="เลขบัตรประชาชนของตัวแทน 13 หลัก" class="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] text-slate-900" />
                      <button type="button" onclick="saveMyProfileIdCard()" class="px-2.5 py-1 rounded-lg bg-[#990000] text-white text-[10px] font-bold shrink-0 cursor-pointer">บันทึกเลข</button>
                    </div>
                    <input type="file" id="my-profile-idcard-file" accept="image/*" onchange="handleProfilePdpaIdCardUpload(this)" class="w-full text-[10px] text-slate-600" />
                  </div>
                  <div id="my-profile-idcard-dummy" class="hidden rounded-xl bg-emerald-50/80 border border-emerald-200 p-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0 space-y-0.5">
                      <div class="flex items-center gap-1.5">
                        <span class="text-[11px] font-bold text-emerald-900">ยืนยันบัตรประชาชนแล้ว (PDPA)</span>
                        <button type="button" onclick="document.getElementById('idcard-pdpa-help')?.classList.toggle('hidden')" class="w-4 h-4 rounded-full bg-emerald-200 text-emerald-900 text-[10px] font-bold inline-flex items-center justify-center cursor-pointer" title="คำอธิบาย">?</button>
                      </div>
                      <div id="my-profile-idcard-masked" class="font-mono text-[11px] font-bold text-emerald-800">X-XXXX-XXXXX-XX-X</div>
                      <div id="idcard-pdpa-help" class="hidden text-[10px] text-emerald-700 pt-0.5">เก็บไฟล์จริงปลอดภัยสำหรับดึงทำสัญญาอัตโนมัติ</div>
                    </div>
                    <button type="button" onclick="document.getElementById('my-profile-idcard-editor')?.classList.toggle('hidden')" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[10px] font-bold shrink-0 cursor-pointer hover:bg-emerald-100/60">แก้ไข</button>
                  </div>
                </div>
              </div>
              <a href="admin_consignment.html" target="_blank" rel="noopener" class="w-full py-2 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs flex items-center justify-between transition">
                <span>📂 เปิดคลังสัญญาของฉัน (Consignment Sandbox)</span>
                <span class="text-[#990000]">↗</span>
              </a>
              </div>
            </details>
            <div class="pt-1.5">
              <button type="button" onclick="openMyCatalogQrCardModal()" class="w-full bg-white hover:bg-amber-50/90 text-neutral-900 border border-amber-400/70 font-bold text-xs py-2 px-3 rounded-xl shadow-2xs flex items-center justify-center gap-2 cursor-pointer transition active:scale-95" title="สร้างรูปการ์ด QR Code สำหรับวางในคอมเมนต์ Facebook แทนการแปะลิงก์">
                <i data-lucide="qr-code" class="w-4 h-4 text-amber-700"></i>
                <span>สร้างการ์ด QR ฝากคอมเมนต์ Facebook (แทนลิงก์)</span>
              </button>
            </div>

            <!-- 🏛️ Admin Only: Lobby Manager & Pending Notification -->
            <div id="profile-admin-lobby-box" class="hidden pt-2 border-t border-amber-200/60 space-y-2">
              <a href="admin_lobby_manager.html" target="_blank" rel="noopener" class="w-full bg-gradient-to-r from-slate-900 via-neutral-900 to-slate-800 hover:from-slate-800 hover:to-neutral-800 text-[#E5C985] border border-amber-500/40 font-bold text-xs py-2.5 px-3 rounded-xl shadow flex items-center justify-between gap-2 transition active:scale-95">
                <span class="flex items-center gap-2">
                  <span>🏛️</span>
                  <span>เข้าหน้า Lobby จัดการ &amp; อนุมัติตัวแทน</span>
                </span>
                <span id="profile-lobby-pending-badge" class="hidden px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black animate-pulse">0 รออนุมัติ</span>
              </a>
              <button type="button" onclick="copyCenterCatalogLink()" class="w-full bg-white hover:bg-amber-50 text-neutral-900 border border-amber-400/80 font-bold text-xs py-2.5 px-3 rounded-xl shadow-2xs flex items-center justify-center gap-2 cursor-pointer transition active:scale-95" title="คัดลอกลิงก์ส่วนกลางบริษัท (Siwasup Center) สำหรับส่งลูกค้าใหม่หรือโพสต์เพจกลาง">
                <i data-lucide="building-2" class="w-4 h-4 text-amber-700"></i>
                <span>คัดลอกลิงก์กลางบริษัท (Siwasup Center)</span>
              </button>
            </div>
          </div>

          <div id="profile-tab-score" class="hidden space-y-3">

          <!-- 4 Archetype Stage Visual Selector (Hidden until Keybox/Leaderboard launch) -->
          <div class="hidden bg-slate-950/95 p-3 rounded-2xl border border-amber-500/30 text-white space-y-2 shadow-sm">
            <div class="flex items-center justify-between text-xs font-bold text-amber-300">
              <span class="flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                <span>สายตัวละคร (Archetype Stages):</span>
              </span>
              <span id="profile-active-tier-name" class="text-emerald-400 font-mono font-bold">🐻 หมีตื่นตัว</span>
            </div>

            <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
              <button type="button" onclick="previewProfileArchetypeStage('bear')" id="evo-stage-bear" class="evo-stage-node flex flex-col items-center p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer relative">
                <img src="assets/characters/badge_bear.png" alt="Bear" class="w-8 h-8 object-contain drop-shadow" />
                <span class="text-[9px] font-bold text-slate-300 mt-0.5">หมีตื่นตัว</span>
                <span class="text-[8px] text-slate-400">เริ่มต้น</span>
              </button>
              <button type="button" onclick="previewProfileArchetypeStage('wolf')" id="evo-stage-wolf" class="evo-stage-node flex flex-col items-center p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer relative">
                <img src="assets/characters/badge_wolf.png" alt="Wolf" class="w-8 h-8 object-contain drop-shadow" />
                <span class="text-[9px] font-bold text-slate-300 mt-0.5">หมาป่า</span>
                <span class="text-[8px] text-emerald-400/80">ขยัน ≥100</span>
              </button>
              <button type="button" onclick="previewProfileArchetypeStage('lion')" id="evo-stage-lion" class="evo-stage-node flex flex-col items-center p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer relative">
                <img src="assets/characters/badge_lion.png" alt="Lion" class="w-8 h-8 object-contain drop-shadow" />
                <span class="text-[9px] font-bold text-slate-300 mt-0.5">สิงห์สุขุม</span>
                <span class="text-[8px] text-amber-400/80">ผลงาน ≥300</span>
              </button>
              <button type="button" onclick="previewProfileArchetypeStage('falcon')" id="evo-stage-falcon" class="evo-stage-node flex flex-col items-center p-1.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer relative">
                <img src="assets/characters/badge_falcon.png" alt="Falcon" class="w-8 h-8 object-contain drop-shadow" />
                <span class="text-[9px] font-bold text-[#E5C985] mt-0.5">เหยี่ยวเวหา</span>
                <span class="text-[8px] text-stone-300">Specialist</span>
              </button>
              <button type="button" onclick="previewProfileArchetypeStage('eagle')" id="evo-stage-eagle" class="evo-stage-node flex flex-col items-center p-1.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer relative">
                <img src="assets/characters/badge_eagle.png" alt="Eagle" class="w-8 h-8 object-contain drop-shadow" />
                <span class="text-[9px] font-bold text-yellow-300 mt-0.5">พญาอินทรี</span>
                <span class="text-[8px] text-yellow-400/90">Super Star</span>
              </button>
              <button type="button" onclick="previewProfileArchetypeStage('gryphon')" id="evo-stage-gryphon" class="evo-stage-node flex flex-col items-center p-1.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-400/60 transition cursor-pointer relative">
                <img src="assets/characters/badge_gryphon.png" alt="Gryphon" class="w-8 h-8 object-contain drop-shadow" />
                <span class="text-[9px] font-bold text-amber-300 mt-0.5">กริฟฟอน</span>
                <span class="text-[8px] text-rose-300">Master</span>
              </button>
            </div>

            <div id="profile-animal-quote" class="text-[11px] text-amber-200/90 italic font-medium">“มองไกล เห็นโอกาส พาไปได้ไกลกว่า”</div>
            <div id="profile-animal-desc" class="text-[11px] text-slate-200 font-normal leading-relaxed"></div>
          </div>

          <!-- Dual-Track Milestone Checkpoints (Minimal Modern Pro Light Card) -->
          <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-2xs space-y-2.5">
            <div class="text-xs font-extrabold text-slate-900 flex items-center justify-between">
              <span class="flex items-center gap-1.5">
                <i data-lucide="bar-chart-2" class="w-4 h-4 text-[#990000]"></i>
                <span>คะแนน &amp; เกจพลังตัวแทน</span>
                <button type="button" onclick="document.getElementById('profile-scoring-help-box')?.classList.toggle('hidden')" class="w-4 h-4 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold inline-flex items-center justify-center cursor-pointer hover:bg-slate-300" title="กติกาการนับคะแนน">?</button>
              </span>
              <span class="text-[10px] text-slate-500 font-normal">อัปเดตตามกิจกรรมจริง</span>
            </div>

            <!-- Track 1: Activity Evolution Bar -->
            <div class="space-y-1">
              <div class="flex justify-between items-center text-[11px]">
                <span class="font-bold text-slate-700">ความขยัน (Activity)</span>
                <span id="profile-act-checkpoint-label" class="font-mono font-bold text-[#8C6D2E]">0 / 100 แต้ม</span>
              </div>
              <div class="relative w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                <div id="profile-act-evo-bar" class="bg-[#C2A460] h-full rounded-full transition-all duration-500" style="width: 0%;"></div>
              </div>
              <div id="profile-act-quest-Breakdown" class="hidden"></div>
            </div>

            <!-- Track 2: Performance Evolution Bar -->
            <div class="space-y-1 pt-1.5 border-t border-slate-100">
              <div class="flex justify-between items-center text-[11px]">
                <span class="font-bold text-slate-700">ผลงานปิดดีล (Performance)</span>
                <span id="profile-perf-checkpoint-label" class="font-mono font-bold text-[#990000]">0 / 300 แต้ม</span>
              </div>
              <div class="relative w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                <div id="profile-perf-evo-bar" class="bg-[#990000] h-full rounded-full transition-all duration-500" style="width: 0%;"></div>
              </div>
              <div id="profile-perf-quest-Breakdown" class="hidden"></div>
            </div>

            <!-- 🛡️ Automated Real-Action Scoring Notice (Hidden behind ? button) -->
            <div id="profile-scoring-help-box" class="hidden pt-2 border-t border-slate-100">
              <div class="p-2 rounded-lg bg-slate-900/90 border border-slate-700/80 text-[9.5px] text-slate-300 leading-relaxed flex items-start gap-2">
                <span class="text-amber-400 shrink-0 mt-0.5">🛡️</span>
                <div>
                  <strong class="text-amber-300">ระบบคำนวณแต้มอัตโนมัติ (Verified Action Only):</strong> คะแนนจะเพิ่มขึ้นตามกิจกรรมจริงในระบบเท่านั้น เช่น สแกนเข้าประชุม (+10), แชร์ลิงก์บ้านให้ลูกค้า (+5), ส่งภาพติดป้าย GPS (+15), พาชมบ้าน (+50) และปิดใบจอง (+100)
                </div>
              </div>
            </div>
          </div>

          <!-- Score Breakdown Grid (Minimal Modern Pro) -->
          <div class="grid grid-cols-2 gap-2.5 text-center">
            <div class="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1">
              <div class="text-[11px] text-slate-500 font-semibold flex items-center justify-center gap-1.5">
                <i data-lucide="activity" class="w-3.5 h-3.5 text-[#C2A460]"></i>
                <span>คะแนนกิจกรรม</span>
              </div>
              <div id="profile-act-pts" class="text-2xl font-extrabold text-slate-900 font-mono">0</div>
              <div class="text-[10px] text-slate-400">ประชุม / ป้าย GPS / แชร์</div>
            </div>

            <div class="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1">
              <div class="text-[11px] text-slate-500 font-semibold flex items-center justify-center gap-1.5">
                <i data-lucide="award" class="w-3.5 h-3.5 text-[#990000]"></i>
                <span>คะแนนผลงาน</span>
              </div>
              <div id="profile-perf-pts" class="text-2xl font-extrabold text-slate-900 font-mono">0</div>
              <div class="text-[10px] text-slate-400">ฝากทรัพย์ / จอง / ปิดโอน</div>
            </div>
          </div>

          <!-- Total Points Big Pill -->
          <div class="bg-[#990000] text-white p-3 rounded-2xl shadow-xs flex items-center justify-between px-4">
            <div class="flex items-center gap-2.5">
              <i data-lucide="award" class="w-5 h-5 text-[#E5CF94] stroke-[1.75]"></i>
              <div>
                <div class="text-[10px] text-red-100/80">คะแนนสะสมรวมทั้งหมด</div>
                <div class="font-bold text-xs">จัดอันดับใน Leaderboard</div>
              </div>
            </div>
            <div id="profile-total-pts" class="text-2xl font-extrabold font-mono text-[#E5CF94]">0</div>
          </div>

          <!-- Quick Action Buttons -->
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="closeMyProfileModal(); openMeetingCheckinModal();" class="bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 hover:border-[#C2A460] font-bold py-2.5 px-2.5 rounded-xl text-xs shadow-2xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer">
              <i data-lucide="qr-code" class="w-4 h-4 text-[#990000] stroke-[1.75]"></i>
              <span>เช็คชื่อเข้าประชุม (+10)</span>
            </button>
            <button type="button" onclick="closeMyProfileModal(); openVinylProofModal();" class="bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 hover:border-[#C2A460] font-bold py-2.5 px-2.5 rounded-xl text-xs shadow-2xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer">
              <i data-lucide="camera" class="w-4 h-4 text-[#C2A460] stroke-[1.75]"></i>
              <span>ส่งภาพติดป้าย GPS (+15)</span>
            </button>
          </div>
          </div>

          <!-- View Full Leaderboard Link -->
          <button type="button" onclick="closeMyProfileModal(); openAgentLeaderboardModal();" class="hidden w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2.5 px-3 rounded-xl text-xs items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer">
            <i data-lucide="trophy" class="w-3.5 h-3.5 text-amber-600"></i>
            <span>ดูอันดับในทำเนียบตัวแทน (Leaderboard 125)</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 🔑 NPA Key Dispatch & Messenger Tracking Modal (Demo Prototype - 3-Tier Architecture & Safe Mobile Clearance) -->
    <div 
      id="npa-key-dispatch-modal" 
      onclick="if(event.target === this) closeNpaKeyModal()"
      class="fixed inset-0 z-[9999] bg-neutral-950/65 backdrop-blur-xs flex items-center justify-center px-3 pt-10 pb-6 sm:p-6 hidden modal-backdrop"
    >
      <!-- Modal Container: ล็อกความสูง max-h-[82dvh] sm:max-h-[88dvh] ไม่มุดขอบบน Chrome -->
      <div class="relative w-full max-w-lg max-h-[82dvh] sm:max-h-[88dvh] bg-white rounded-3xl shadow-2xl border border-neutral-200/80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        <!-- 1. Sticky Header: ล็อกส่วนหัวไว้กับที่ ไม่ให้ไหลขึ้นไปมุดขอบบน -->
        <div class="px-4 py-3.5 sm:px-5 sm:py-4 bg-white border-b border-neutral-100 flex items-start justify-between gap-3 shrink-0">
          <div class="flex items-start gap-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-neutral-900 text-[#D4BC8B] flex items-center justify-center text-sm shrink-0 mt-0.5 shadow-2xs">
              <i data-lucide="key" class="w-4 h-4 text-[#D4BC8B]"></i>
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <h3 id="npa-modal-title" class="text-sm sm:text-base font-bold text-neutral-900 leading-snug">
                  ระบบเบิกกุญแจ NPA & ติดตาม Messenger
                </h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/70 shrink-0">
                  Demo Prototype
                </span>
              </div>
              <p class="text-[11px] text-neutral-500 mt-0.5 truncate">
                <span id="npa-modal-subtitle">ผู้รับผิดชอบงาน: <strong class="text-neutral-700">พี่ลิลลี่ (Admin ศิวาทรัพย์)</strong></span>
              </p>
            </div>
          </div>

          <!-- ปุ่มปิด (X) ขนาด 32x32px กดง่าย ไม่โดนเบียด -->
          <button 
            type="button" 
            onclick="closeNpaKeyModal()" 
            aria-label="ปิดหน้าต่าง"
            class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- 2. Scrollable Content Body: เลื่อนเฉพาะเนื้อหาด้านใน -->
        <div class="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar" style="touch-action: pan-y !important; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;">
          
          <!-- กล่องแจ้งสถานะระบบ Demo -->
          <div class="p-3 rounded-2xl bg-[#FAF8F5] border border-[#E8DFD1] text-xs text-neutral-700 leading-relaxed shadow-2xs">
            <strong class="text-[#8C734B]">ⓘ สถานะระบบ:</strong> ระบบเบิกกุญแจและประเมินคะแนนตัวแทนนี้เป็นแบบจำลอง (Demo) รอการประชุมสรุปข้อกำหนดร่วมกับ <strong>กูล, บัว และพี่ลิลลี่</strong> เพิ่มเติม
          </div>

          <!-- Stepper Tabs (1. ยื่นขอเบิก / 2. ติดตาม / 3. ตรวจสอบ) -->
          <div class="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-neutral-100 text-center text-[11px] font-semibold">
            <button type="button" id="tab-npa-btn-req" onclick="switchNpaKeyTab('req')" class="py-2 px-1 rounded-xl bg-white text-neutral-900 shadow-2xs transition-all">
              1. ยื่นขอเบิก<br><span class="text-[10px] font-normal text-neutral-500">(Agent)</span>
            </button>
            <button type="button" id="tab-npa-btn-track" onclick="switchNpaKeyTab('track')" class="py-2 px-1 rounded-xl text-neutral-500 hover:text-neutral-800 transition-all">
              2. ติดตาม<br><span class="text-[10px] font-normal">Messenger</span>
            </button>
            <button type="button" id="tab-npa-btn-audit" onclick="switchNpaKeyTab('audit')" class="py-2 px-1 rounded-xl text-neutral-500 hover:text-neutral-800 transition-all">
              3. ตรวจสอบ<br><span class="text-[10px] font-normal">(พี่ลิลลี่)</span>
            </button>
          </div>

          <!-- TAB 1: Agent Key Request Form -->
          <div id="npa-tab-req" class="space-y-3">
            <div class="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-1">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-neutral-400">ข้อมูลทรัพย์ NPA ที่ต้องการเบิกกุญแจ</span>
                <span id="npa-req-bank" class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">SCB</span>
              </div>
              <p id="npa-req-prop-title" class="text-xs sm:text-sm font-bold text-neutral-900 truncate">คอนโด เซ็นทริค ซีน รัชวิภา</p>
              <p class="text-[11px] text-neutral-500">รหัสทรัพย์: <span id="npa-req-prop-id" class="font-mono font-bold text-neutral-700">#1069562</span></p>
            </div>

            <!-- ป้ายเงื่อนไขระยะเวลายืมกุญแจแยกตามแบงก์ (มติ 26 ต.ค. 69 ข้อ 2) -->
            <div id="npa-bank-sla-banner" class="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/90 text-amber-900 text-[11px] space-y-1">
              <div class="font-bold flex items-center gap-1.5">
                <i data-lucide="clock" class="w-3.5 h-3.5 text-amber-700 shrink-0"></i>
                <span id="npa-sla-headline">เงื่อนไขเวลายืมกุญแจตามนโยบายธนาคาร</span>
              </div>
              <ul class="text-[10.5px] space-y-0.5 text-amber-800 list-disc pl-4">
                <li><strong class="text-neutral-900">SCB:</strong> ยืมได้สูงสุด <strong>3 วันทำการ</strong> (+ มีค่ามัดจำคีย์ธนาคาร)</li>
                <li><strong class="text-neutral-900">KBANK / KTB / TTB:</strong> ยืมได้สูงสุด <strong>7 วันทำการ</strong></li>
                <li><strong class="text-neutral-900">SAM / ทรัพย์ทั่วไป:</strong> ยืมได้ตามรอบพาลูกค้าเข้าชม 3-7 วัน</li>
              </ul>
            </div>

            <!-- วิธีรับกุญแจ (อัปเดตตามโมเดล 2 รอบเช้า-บ่าย + Smart Keybox Dual-Use) -->
            <div>
              <label class="block text-xs font-bold text-neutral-800 mb-1.5">วิธีรับมอบกุญแจ <span class="text-red-500">*</span></label>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <label class="cursor-pointer">
                  <input type="radio" name="npa_receive_method" value="รับที่ออฟฟิศ / Smart Keybox" checked class="peer sr-only">
                  <div class="p-2.5 rounded-xl border border-neutral-200 bg-white peer-checked:border-[#C2A460] peer-checked:bg-[#FAF7F2] peer-checked:text-[#8C734B] text-center transition-all shadow-2xs">
                    <div class="font-bold">🏢 ออฟฟิศ (จ.-ส.) / 🔐 Keybox</div>
                    <div class="text-[10px] text-neutral-500 mt-0.5">ในเวลารับกับพี่ลิลลี่ • นอกเวลารหัส OTP</div>
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="npa_receive_method" value="แมสเซนเจอร์ส่งบ้านเอเจนท์/หน้างาน" class="peer sr-only">
                  <div class="p-2.5 rounded-xl border border-neutral-200 bg-white peer-checked:border-[#C2A460] peer-checked:bg-[#FAF7F2] peer-checked:text-[#8C734B] text-center transition-all shadow-2xs">
                    <div class="font-bold">🛵 แมสเซนเจอร์จัดส่ง</div>
                    <div class="text-[10px] text-neutral-500 mt-0.5">ส่งถึงบ้านเอเจนท์ หรือหน้าทรัพย์</div>
                  </div>
                </label>
              </div>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-bold text-neutral-800 mb-1.5">เลือกรอบเปิดบ้าน (สูงสุดวันละ 2 รอบ • เผื่อเวลาชมบ้าน + ถ่ายคอนเทนต์)</label>
                <div class="grid grid-cols-2 gap-2">
                  <input type="date" id="npa-date" class="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-800 focus:outline-none focus:border-neutral-400" />
                  <select id="npa-time" class="w-full px-2.5 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-800 focus:outline-none focus:border-neutral-400">
                    <option value="09:00">🌅 รอบเช้า (09:00 - 12:30 น.)</option>
                    <option value="13:30" selected>🌇 รอบบ่าย (13:30 - 17:00 น.)</option>
                  </select>
                </div>
                <p class="text-[11px] text-emerald-700 font-medium mt-1.5 flex items-center gap-1">
                  <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
                  <span>ให้เวลาเต็มอิ่มรอบละ 3.5 ชม. (พาลูกค้าชมบ้าน + ถ่ายคลิป TikTok/Reels ได้ไม่ต้องรีบ)</span>
                </p>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-bold text-neutral-800 mb-1">ชื่อผู้จะซื้อ (ลูกค้า) <span class="text-red-500">*</span></label>
                  <input type="text" id="npa-client-name" placeholder="คุณสมชาย ใจดี (ต้องระบุเพื่อล็อกสิทธิ์)" class="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-neutral-400" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-neutral-800 mb-1">เบอร์โทรลูกค้า <span class="text-red-500">*</span></label>
                  <input type="tel" id="npa-client-phone" placeholder="08x-xxx-xxxx" class="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-neutral-400" />
                </div>
              </div>

              <!-- ตัวเลือกวิธีส่งคืนกุญแจ / ส่งไม้ต่อเช้า-บ่าย -->
              <div>
                <label class="block text-xs font-bold text-neutral-800 mb-1.5">วิธีส่งคืนกุญแจ / ส่งไม้ต่อคิวบ่าย <span class="text-red-500">*</span></label>
                <div class="grid grid-cols-2 gap-2 text-xs">
                  <label class="cursor-pointer">
                    <input type="radio" name="npa_return_method" value="คล้องกล่อง Smart Keybox ส่งต่อคิวบ่าย" checked class="peer sr-only">
                    <div class="p-2 rounded-xl border border-neutral-200 bg-white peer-checked:border-[#C2A460] peer-checked:bg-[#FAF7F2] peer-checked:text-[#8C734B] text-center transition-all shadow-2xs">
                      <div class="font-bold text-[11px]">🔐 ส่งไม้ต่อคิวบ่าย (Relay)</div>
                      <div class="text-[9.5px] text-neutral-500 mt-0.5">เก็บใส่กล่องคล้องรั้ว + ถ่ายรูปส่งระบบ</div>
                    </div>
                  </label>
                  <label class="cursor-pointer">
                    <input type="radio" name="npa_return_method" value="คืนที่ออฟฟิศให้พี่ลิลลี่ / คืนแบงก์" class="peer sr-only">
                    <div class="p-2 rounded-xl border border-neutral-200 bg-white peer-checked:border-[#C2A460] peer-checked:bg-[#FAF7F2] peer-checked:text-[#8C734B] text-center transition-all shadow-2xs">
                      <div class="font-bold text-[11px]">🏢 คืนพี่ลิลลี่ (ท่าข้าม 12)</div>
                      <div class="text-[9.5px] text-neutral-500 mt-0.5">หิ้วพวงกุญแจ + กล่องรหัสกลับคืนออฟฟิศ</div>
                    </div>
                  </label>
                </div>
              </div>

              <div class="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/70 text-[11px] text-neutral-600 space-y-1.5">
                <div class="font-bold text-neutral-800 flex items-center gap-1.5">
                  <i data-lucide="shield-check" class="w-3.5 h-3.5 text-neutral-700"></i>
                  <span>กฎเหล็กคิวเปิดบ้าน 2 รอบ & ป้องกันการกั๊กบ้าน (อัปเดต 31 ต.ค. 69)</span>
                </div>
                <ul class="list-disc pl-4 space-y-1 text-neutral-500 text-[10.5px]">
                  <li><strong>กรณีมีคิวเช้า-บ่ายต่อกัน:</strong> ภาคเช้าเก็บกุญแจใส่ Smart Keybox คล้องรั้วหน้าบ้านและถ่ายรูปส่งระบบ (พี่ลิลลี่คุมรหัส OTP ผ่านแอปคนเดียว 100% ภาคเช้าเปลี่ยนรหัสไม่ได้) แล้วภาคบ่ายเก็บทั้งกุญแจ+กล่องกลับคืนออฟฟิศ</li>
                  <li><strong>กฎคุ้มครองลีด:</strong> ต้องลงชื่อผู้ซื้อจริงจึงจะล็อกสิทธิ์คอมมิชชัน 15 วัน (หากอ้างว่าไปถ่ายคอนเทนต์อย่างเดียว จะไม่ล็อกสิทธิ์ผู้ซื้อ 0 วัน และต้องส่งลิงก์คลิปที่โพสต์จริงใน 48 ชม.)</li>
                </ul>
              </div>
            </div>
          </div>

          <!-- TAB 2: Messenger & Bank Live Tracker -->
          <div id="npa-tab-track" class="hidden space-y-3">
            <!-- Warning / Timeout Banner -->
            <div id="key-timeout-banner" class="bg-amber-50 border border-amber-200/90 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-amber-900 shadow-2xs">
              <span class="text-base leading-none">⚠️</span>
              <div class="space-y-0.5">
                <div class="font-bold flex items-center gap-1.5">
                  <span>ตรวจพบเคสอาจค้าง (14:15 น. เกินเวลานัด 15 นาที)</span>
                  <span class="bg-amber-200 text-amber-900 text-[9px] px-1.5 py-0.2 rounded-full font-bold">Smart Alert</span>
                </div>
                <div class="text-[11px] text-amber-700 leading-tight">
                  นัดหมาย 14:00 น. หาก Messenger เน็ตหลุด/แบตหมด หรือลืมกด แต่ Agent หน้างานได้รับกุญแจแล้ว สามารถใช้ปุ่ม <strong>Fail-Safe Override</strong> ด้านล่างเพื่อปลดล็อคขั้นตอนได้ทันที
                </div>
              </div>
            </div>

            <div class="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3.5 space-y-2">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-neutral-900">สถานะคำขอเบิกกุญแจ #KEY-2026-089</span>
                <span id="key-track-status-pill" class="bg-sky-100 text-sky-800 font-bold px-2.5 py-0.5 rounded-full text-[10px]">กำลังวิ่งส่ง</span>
              </div>
              
              <div class="space-y-2.5 pt-1 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                  <span class="text-neutral-700">10:00 น. - Agent ยื่นคำขอเบิกกุญแจเข้าระบบ</span>
                </div>
                <div class="flex items-center gap-2.5">
                  <span class="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                  <span class="text-neutral-700">10:30 น. - <strong>พี่ลิลลี่</strong> ตรวจสอบเอกสาร & อนุมัติใบส่งตัวธนาคาร</span>
                </div>
                <div class="flex items-center gap-2.5" id="key-step-3-row">
                  <span id="key-step-3-icon" class="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center text-[10px] font-bold animate-pulse">🛵</span>
                  <span id="key-step-3-text" class="font-bold text-sky-800">13:15 น. - Messenger (พี่สมชาย) รับกุญแจจาก สนง.ใหญ่ กำลังวิ่งไปหน้างาน</span>
                </div>
                <div class="flex items-center gap-2.5 text-neutral-400" id="key-step-4-row">
                  <span id="key-step-4-icon" class="w-5 h-5 rounded-full bg-neutral-200 text-neutral-500 flex items-center justify-center text-[10px] font-bold">4</span>
                  <span id="key-step-4-text">รอส่งมอบกุญแจให้ Agent ณ หน้าบ้าน (นัด 14:00 น.)</span>
                </div>
                <div class="flex items-center gap-2.5 text-neutral-400" id="key-step-5-row">
                  <span id="key-step-5-icon" class="w-5 h-5 rounded-full bg-neutral-200 text-neutral-500 flex items-center justify-center text-[10px] font-bold">5</span>
                  <span id="key-step-5-text">รอรับกุญแจคืน & ถ่ายรูปยืนยันปิดล็อกบ้าน</span>
                </div>
              </div>
            </div>

            <!-- Fail-Safe & Admin Override Controls -->
            <div class="bg-gradient-to-br from-[#FAF8F5] to-white border border-[#E8DFD1] rounded-2xl p-3.5 space-y-2 text-xs shadow-2xs">
              <div class="flex items-center justify-between">
                <div class="font-bold text-neutral-900 flex items-center gap-1.5">
                  <span class="text-[#C2A460]">⚡</span>
                  <span>ระบบปลดล็อคสถานะฉุกเฉิน (Fail-Safe & Master Override)</span>
                </div>
                <span class="text-[10px] bg-[#F4EBD9] text-[#8A6A1F] font-bold px-2 py-0.5 rounded-full">แก้เคสค้าง</span>
              </div>
              <p class="text-[11px] text-neutral-500 leading-relaxed">
                กรณี Messenger เน็ตหลุด/แบตหมด หรือลืมกด แต่หน้างานจริงส่งมอบกุญแจแล้ว สามารถเลือกวิธียืนยันด้านล่างเพื่อ <strong>บังคับเลื่อนสถานะ (Force Advance)</strong> ให้ระบบทำงานต่อได้ทันที:
              </p>

              <!-- ปุ่ม Action 4 ปุ่ม -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <!-- 1. ปุ่มพี่ลิลลี่ Override -->
                <button type="button" onclick="overrideKeyStep('admin_handover')" class="bg-amber-600 hover:bg-amber-700 text-white font-bold p-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer">
                  <span>🔑</span>
                  <span>พี่ลิลลี่ บังคับส่งมอบ (โทรเช็คแล้ว)</span>
                </button>

                <!-- 2. ปุ่ม Agent กดยืนยันสวนทาง -->
                <button type="button" onclick="overrideKeyStep('agent_confirm')" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer">
                  <span>📲</span>
                  <span>Agent กดยืนยัน: ได้กุญแจแล้ว</span>
                </button>

                <!-- 3. ปุ่มปิดเคสส่งคืนกุญแจ -->
                <button type="button" onclick="overrideKeyStep('complete_return')" class="bg-neutral-900 hover:bg-black text-white font-bold p-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer">
                  <span>🔒</span>
                  <span>บันทึกส่งคืน & ปิดล็อกบ้าน</span>
                </button>

                <!-- 4. ปุ่มรีเซ็ตสำหรับจำลองใหม่ -->
                <button type="button" onclick="overrideKeyStep('reset')" class="bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-300 font-semibold p-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer">
                  <span>🔄</span>
                  <span>รีเซ็ตสถานะเพื่อสาธิตใหม่</span>
                </button>
              </div>

              <!-- บันทึก Audit Log ทันทีที่กด -->
              <div id="key-override-log" class="hidden text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-xl p-2.5 flex items-center gap-2">
                <span class="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">✓</span>
                <span id="key-override-log-text">ปลดล็อคสถานะสำเร็จ</span>
              </div>
            </div>

            <!-- Messenger Contact Card -->
            <div class="bg-white border border-neutral-200/80 rounded-2xl p-3 flex items-center justify-between text-xs shadow-2xs">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 font-bold">🛵</div>
                <div>
                  <div class="font-bold text-neutral-900">คุณสมชาย (Messenger ศิวาทรัพย์)</div>
                  <div class="text-[11px] text-neutral-500">โทร 089-224-xxxx • Honda Wave ดำ-แดง</div>
                </div>
              </div>
              <a href="tel:089224xxxx" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition-all">
                <i data-lucide="phone" class="w-3.5 h-3.5"></i>
                <span>โทร</span>
              </a>
            </div>
          </div>

          <!-- TAB 3: Admin Lily Audit & Agent Trust Score -->
          <div id="npa-tab-audit" class="hidden space-y-3">
            <div class="bg-gradient-to-br from-neutral-900 to-neutral-800 text-white p-3.5 rounded-2xl space-y-2 shadow-xs">
              <div class="flex justify-between items-center text-xs">
                <span class="text-neutral-400">ตัวแทนที่เบิกกุญแจ</span>
                <span class="bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-bold px-2.5 py-0.5 rounded-full">Fast-Track Trusted</span>
              </div>
              <div class="flex items-center justify-between">
                <div>
                  <div class="font-bold text-base">ภมรมาศ (Agent S02 / บัว)</div>
                  <div class="text-xs text-neutral-400">ประวัติเบิกกุญแจ: 18 ครั้ง | กุญแจหาย: 0 ครั้ง</div>
                </div>
                <div class="text-right">
                  <div class="text-2xl font-black text-[#C2A460]">96 <span class="text-xs font-normal text-neutral-400">/ 100</span></div>
                  <div class="text-[10px] text-neutral-400">Trust Score</div>
                </div>
              </div>
            </div>

            <!-- Quick Scoring by Lily -->
            <div class="space-y-1.5 text-xs">
              <div class="font-bold text-neutral-900 flex items-center gap-1">
                <i data-lucide="award" class="w-3.5 h-3.5 text-[#C2A460]"></i>
                <span>แผงตัดเกรด & บันทึกคะแนนโดยพี่ลิลลี่ (1-Click Audit):</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" onclick="rateAgentDemo('punctual')" class="bg-white hover:bg-emerald-50 border border-neutral-200 hover:border-emerald-300 p-2 rounded-xl text-left transition-all">
                  <div class="font-bold text-emerald-700 text-xs">+5 ⭐ ตรงเวลาดีเยี่ยม</div>
                  <div class="text-[10px] text-neutral-400">มารอ Messenger ตามนัด</div>
                </button>
                <button type="button" onclick="rateAgentDemo('keysafe')" class="bg-white hover:bg-emerald-50 border border-neutral-200 hover:border-emerald-300 p-2 rounded-xl text-left transition-all">
                  <div class="font-bold text-emerald-700 text-xs">+5 🔑 กุญแจครบ 100%</div>
                  <div class="text-[10px] text-neutral-400">ล็อกบ้าน ปิดน้ำไฟเรียบร้อย</div>
                </button>
                <button type="button" onclick="rateAgentDemo('report')" class="bg-white hover:bg-sky-50 border border-neutral-200 hover:border-sky-300 p-2 rounded-xl text-left transition-all">
                  <div class="font-bold text-sky-700 text-xs">+3 📝 รีพอร์ตผลไว</div>
                  <div class="text-[10px] text-neutral-400">ส่ง Feedback ลูกค้าใน 24 ชม.</div>
                </button>
                <button type="button" onclick="rateAgentDemo('late')" class="bg-white hover:bg-rose-50 border border-neutral-200 hover:border-rose-300 p-2 rounded-xl text-left transition-all">
                  <div class="font-bold text-rose-700 text-xs">-5 ⚠️ มาสาย > 20 นาที</div>
                  <div class="text-[10px] text-neutral-400">Messenger ต้องยืนรอ</div>
                </button>
              </div>
            </div>

            <div class="text-[11px] text-neutral-600 bg-[#FAF8F5] border border-[#E8DFD1] rounded-2xl p-2.5">
              <strong>เกณฑ์ระบบ:</strong> Agent ที่มีคะแนนเกิน 85 แต้มจะได้รับสิทธิ์ <em>Fast-Track</em> เบิกกุญแจฟรีโดยไม่ต้องวางเงินประกัน 1,000 บาท หากคะแนนต่ำกว่า 70 แต้ม ระบบจะระงับการเบิกอัตโนมัติ
            </div>
          </div>
        </div>

        <!-- 3. Sticky Bottom Bar: ปุ่มยืนยัน + ปุ่มปิดด้านล่าง -->
        <div class="p-3.5 bg-white border-t border-neutral-100 flex items-center gap-2 shrink-0">
          <button 
            type="button"
            onclick="closeNpaKeyModal()"
            class="px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
          <button 
            type="button"
            onclick="submitNpaKeyRequestDemo()"
            class="flex-1 py-2.5 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <i data-lucide="key" class="w-3.5 h-3.5"></i>
            <span>ยืนยันคำขอเบิกกุญแจ</span>
          </button>
        </div>

      </div>
    </div>

    <!-- 📅 Admin Appointments & Showing Queue Modal (สำหรับบัว, กูล, พี่ลิลลี่) -->
    <div id="admin-appointments-modal" onclick="if(event.target === this) closeAdminCaseAppointments()" class="hidden modal-backdrop fixed inset-0 z-[9999] bg-neutral-950/65 backdrop-blur-xs flex items-center justify-center px-3 pt-6 pb-6 sm:p-6">
      <div class="relative w-full max-w-lg max-h-[85dvh] bg-white rounded-3xl shadow-2xl border border-neutral-200/90 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        <!-- Header -->
        <div class="sticky top-0 z-30 px-5 py-4 bg-white/95 backdrop-blur-md border-b border-neutral-100 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3 min-w-0 pr-2">
            <div class="w-9 h-9 rounded-xl bg-neutral-900 text-[#E5C985] flex items-center justify-center text-sm shadow-xs shrink-0 font-bold">
              <i data-lucide="calendar" class="w-4 h-4 text-[#C2A460]"></i>
            </div>
            <div class="min-w-0">
              <h3 class="text-sm sm:text-base font-bold text-neutral-900 tracking-tight leading-tight truncate">คิวนัดหมายเข้าชมบ้าน & ลีดผู้ซื้อ</h3>
              <p class="text-[10px] sm:text-xs text-neutral-500 truncate">ระบบติดตามสำหรับผู้บริหาร • บัว, กูล, พี่ลิลลี่</p>
            </div>
          </div>
          <button type="button" onclick="closeAdminCaseAppointments()" aria-label="ปิดหน้าต่าง" class="w-9 h-9 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer shrink-0">
            <i data-lucide="x" class="w-5 h-5 stroke-[2.2]"></i>
          </button>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar" style="touch-action: pan-y !important; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;">
          
          <!-- Property Mini Info -->
          <div class="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs">
            <div class="min-w-0">
              <div class="text-[10px] text-neutral-400 font-mono" id="admin-app-prop-id">#1069562</div>
              <div class="font-bold text-neutral-900 truncate text-xs sm:text-sm" id="admin-app-prop-title">คอนโด เซ็นทริค ซีน รัชวิภา</div>
              <div class="text-[11px] text-[#8C6D23] font-semibold mt-0.5" id="admin-app-prop-price">฿3,410,000</div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
              เปิดให้เข้าชม
            </span>
          </div>

          <!-- Key Location Live Status Box (อัปเดตโลจิกจริง: ออฟฟิศ จ.-ส. + Smart Keybox Dual-Use) -->
          <div class="bg-gradient-to-r from-neutral-900 to-neutral-800 text-white p-3.5 rounded-2xl border border-neutral-700/60 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="text-neutral-400 flex items-center gap-1.5 font-semibold">
                <i data-lucide="key" class="w-3.5 h-3.5 text-[#C2A460]"></i>
                <span>สถานะกุญแจ & โหมดส่งมอบ (Key Custody):</span>
              </span>
              <span id="admin-app-key-status-badge" class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                โหมดส่งไม้ต่อ เช้า➔บ่าย (Relay Active)
              </span>
            </div>
            <div class="text-xs text-neutral-200 leading-relaxed" id="admin-app-key-desc">
              • <strong>จ.–ส. (เวลาทำการ):</strong> รับกับพี่ลิลลี่ ณ ออฟฟิศท่าข้าม 12 หรือเรียก Messenger ส่งบ้านเอเจนท์<br>
              • <strong>นอกเวลา / ส่งไม้ต่อเช้า-บ่าย:</strong> ใช้ <strong>Smart Keybox รุ่นห่วงคล้องพกพา (TTLock OTP)</strong> พี่ลิลลี่คุมรหัสจากออฟฟิศคนเดียว 100% (ภาคเช้าเปลี่ยนรหัสหนีไม่ได้)
            </div>
          </div>

          <!-- Timeline Showing Queue (กฎเหล็ก: 1 บ้าน รับสูงสุดวันละ 2 รอบ เผื่อเวลาทำคอนเทนต์) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between text-xs font-bold text-neutral-800">
              <span>ตารางคิวเปิดบ้าน (สูงสุด 2 รอบ/วัน):</span>
              <span class="text-[11px] text-emerald-700 font-semibold">ว่าง 0/2 รอบวันนี้</span>
            </div>

            <div class="bg-neutral-50 border border-dashed border-neutral-300 rounded-2xl p-4 text-center space-y-1.5">
              <div class="text-sm font-bold text-neutral-700">📅 ยังไม่มีคิวนัดหมายเข้าชมสำหรับทรัพย์นี้</div>
              <p class="text-[11px] text-neutral-500 leading-relaxed">
                เมื่อตัวแทนแจ้งนัดเปิดบ้านผ่านระบบหรือ LINE OA น้องศิวา รายชื่อรอบเช้า (09:00–12:30 น.) และรอบบ่าย (13:30–17:00 น.) จะมาแสดงที่นี่อัตโนมัติ
              </p>
            </div>

            <!-- Live Customer Lock 15-Day Console -->
            <div class="space-y-2 pt-1">
              <div class="flex items-center justify-between text-xs font-bold text-neutral-800">
                <span>🔐 รายการล็อกสิทธิ์ลูกค้า (15 วัน • ข้อมูลจริง):</span>
                <button type="button" onclick="if(typeof loadAdminCustomerLocks==='function')loadAdminCustomerLocks()" class="text-[10px] px-2 py-0.5 rounded bg-neutral-900 text-[#E5C985] font-bold cursor-pointer">🔄 รีเฟรช</button>
              </div>
              <div id="admin-lock-list-container" class="space-y-2 max-h-56 overflow-y-auto custom-scrollbar text-xs">
                <div class="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-500 text-center">กำลังโหลดรายการล็อกลูกค้า...</div>
              </div>
            </div>

            <!-- Anti-Hoarding & Lock Policy Notice -->
            <div class="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/80 text-[10.5px] text-rose-900 leading-relaxed">
              🛡️ <strong>กฎล็อกสิทธิ์ลูกค้า (มติ 25-11-69):</strong> ล็อกสิทธิ์ลูกค้าได้ <strong>15 วัน</strong> (Admin ต่ออายุได้หากเกิดเหตุขัดข้องจากระบบ) • กรณีเซลล์ชนกันให้ลูกค้าเป็นผู้เลือก • หากมีการจองบ้านแล้วห้ามเปลี่ยนเซลล์ • บ้าน 1 หลังรับสูงสุด 2 รอบ/วัน
            </div>

          </div>

        </div>

        <!-- Footer Actions -->
        <div class="p-3.5 bg-white border-t border-neutral-100 flex items-center justify-between gap-2 shrink-0">
          <button type="button" onclick="closeAdminCaseAppointments()" class="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold transition cursor-pointer">
            ปิดหน้าต่าง
          </button>
          <button type="button" onclick="closeAdminCaseAppointments(); openNpaKeyModal(currentAdminAppPropId, 'track');" class="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-[#E5C985] text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-xs">
            <i data-lucide="key" class="w-3.5 h-3.5 text-[#C2A460]"></i>
            <span>ตรวจดูสถานะกุญแจเคสนี้</span>
          </button>
        </div>

      </div>
    </div>

    <!-- 🔍 Fullscreen Image Lightbox Modal -->
    <div id="detail-lightbox-modal" onclick="if(event.target === this) closeDetailImageLightbox()" class="hidden fixed inset-0 z-[10050] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-2 sm:p-6 select-none">
      <div class="absolute top-3 left-4 right-4 flex items-center justify-between z-20">
        <span id="detail-lightbox-counter" class="bg-white/15 backdrop-blur-md text-white text-xs font-bold px-3 py-1 rounded-full border border-white/20">📷 1 / 1</span>
        <button type="button" onclick="closeDetailImageLightbox()" aria-label="ปิดภาพขยาย" class="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer border border-white/20 active:scale-90">
          <i data-lucide="x" class="w-5 h-5 stroke-[2.5]"></i>
        </button>
      </div>
      <div class="relative w-full max-w-5xl max-h-[82dvh] flex items-center justify-center">
        <button type="button" id="detail-lightbox-prev" onclick="stepDetailLightbox(-1)" aria-label="ภาพก่อนหน้า" class="absolute left-1 sm:left-3 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white flex items-center justify-center border border-white/25 shadow-lg transition-all active:scale-95 cursor-pointer">
          <i data-lucide="chevron-left" class="w-6 h-6 stroke-[2.5]"></i>
        </button>
        <img id="detail-lightbox-img" src="" alt="ภาพขยาย" class="max-w-full max-h-[80dvh] object-contain rounded-xl shadow-2xl">
        <button type="button" id="detail-lightbox-next" onclick="stepDetailLightbox(1)" aria-label="ภาพถัดไป" class="absolute right-1 sm:right-3 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-900/80 hover:bg-neutral-900 text-white flex items-center justify-center border border-white/25 shadow-lg transition-all active:scale-95 cursor-pointer">
          <i data-lucide="chevron-right" class="w-6 h-6 stroke-[2.5]"></i>
        </button>
      </div>
      <div id="detail-lightbox-thumbs" class="mt-3 flex gap-2 overflow-x-auto max-w-full px-2 py-1 custom-scrollbar"></div>
    </div>

    <!-- QR COMMENT CARD MODAL (Facebook Comment QR Card Generator) -->
    <div id="modal-catalog-qr-card" onclick="if(event.target === this) closeMyCatalogQrCardModal()" class="hidden fixed inset-0 z-[10070] bg-neutral-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div class="bg-white rounded-3xl w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl border border-amber-200/60 my-auto">
        <div class="bg-gradient-to-r from-[#0B0F19] via-[#131A2C] to-[#0B0F19] px-5 py-3.5 flex items-center justify-between border-b border-amber-500/30">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-[#E5C985] shrink-0">
              <i data-lucide="qr-code" class="w-4 h-4"></i>
            </span>
            <div class="min-w-0">
              <h3 class="text-xs sm:text-sm font-black text-white leading-snug">การ์ด QR ฝากคอมเมนต์ Facebook</h3>
              <p class="text-[10px] text-amber-300/90 leading-snug">แนบเป็นรูปแทนลิงก์ ไม่โดนกลุ่มบล็อก URL</p>
            </div>
          </div>
          <button type="button" onclick="closeMyCatalogQrCardModal()" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer shrink-0">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="p-4 sm:p-5 space-y-3.5 bg-neutral-50">
          <div>
            <label for="qr-card-headline-select" class="block text-[11px] font-bold text-neutral-700 mb-1">ข้อความพาดหัวบนการ์ด:</label>
            <select id="qr-card-headline-select" onchange="renderMyCatalogQrCard()" class="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500">
              <option value="รวมทรัพย์ธนาคารราคาดี พร้อมจัดสินเชื่อ">รวมทรัพย์ธนาคารราคาดี พร้อมจัดสินเชื่อ</option>
              <option value="บ้านสวยคัดพิเศษ กว่า 5,000+ รายการทั่วไทย">บ้านสวยคัดพิเศษ กว่า 5,000+ รายการทั่วไทย</option>
              <option value="สแกนชมบ้านมือสองราคาต่ำกว่าตลาด">สแกนชมบ้านมือสองราคาต่ำกว่าตลาด</option>
            </select>
          </div>

          <div class="bg-white p-2.5 rounded-2xl border border-neutral-200 shadow-inner flex flex-col items-center">
            <canvas id="catalog-qr-card-canvas" width="1080" height="1080" class="hidden"></canvas>
            <img id="catalog-qr-card-preview" alt="การ์ด QR ส่วนตัว" class="w-full max-w-[320px] aspect-square rounded-xl shadow-md bg-[#0B0F19] object-contain" />
            <p id="qr-card-target-caption" class="text-[10px] text-neutral-500 font-mono mt-2 break-words text-center leading-relaxed max-w-full"></p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button type="button" onclick="downloadMyCatalogQrCard()" class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#C2A460] via-[#E5CF94] to-[#A98B45] text-neutral-950 font-black text-xs shadow flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-95 transition cursor-pointer">
              <i data-lucide="download" class="w-4 h-4"></i>
              <span>บันทึกรูป (PNG)</span>
            </button>
            <button type="button" onclick="copyMyCatalogQrCardImage()" class="hidden sm:flex w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-[#E5C985] border border-neutral-700 font-bold text-xs shadow items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer">
              <i data-lucide="copy" class="w-4 h-4"></i>
              <span>Copy รูป (Ctrl+V)</span>
            </button>
          </div>
          <button type="button" onclick="closeMyCatalogQrCardModal(); if (typeof openMyProfileModal === 'function') openMyProfileModal();" class="w-full py-2 px-3 rounded-xl bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-300 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer">
            <span>← กลับหน้าโปรไฟล์</span>
          </button>
          <p class="text-[10px] text-neutral-500 text-center leading-relaxed">
            📱 กด <strong>บันทึกรูป (PNG)</strong> แล้วแนบรูปในช่องคอมเมนต์ Facebook ได้เลย<span class="hidden sm:inline"><br>💻 บนคอมพ์: กด <strong>Copy รูป</strong> แล้วกด <kbd class="px-1 py-0.5 bg-neutral-200 rounded text-[9px] font-mono">Ctrl+V</kbd> ในช่องคอมเมนต์ได้ทันที</span>
          </p>
        </div>
      </div>
    </div>

    <!-- AGENT INTRO POPUP (Shared Client Link Welcome Modal) -->
    <div id="modal-agent-intro" onclick="if(event.target === this) closeAgentIntroModal()" class="hidden fixed inset-0 z-[10065] bg-neutral-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto" style="word-break: keep-all;">
      <div class="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-slate-200 overflow-hidden my-auto">
        <div class="bg-[#990000] px-5 py-4 border-b-2 border-[#C2A460] flex items-center justify-between">
          <div class="flex items-center gap-2 text-white">
            <i data-lucide="sparkles" class="w-4 h-4 text-[#C2A460] shrink-0"></i>
            <span class="text-xs font-extrabold tracking-wide uppercase">Siwasup Asset</span>
          </div>
          <button type="button" onclick="closeAgentIntroModal()" class="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer" aria-label="ปิด">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
        <div class="p-5 text-center space-y-3.5">
          <div class="relative inline-block">
            <img id="intro-agent-avatar" src="assets/icons/icon-192.png" alt="ที่ปรึกษาอสังหาริมทรัพย์" class="w-20 h-20 rounded-full object-cover border-2 border-[#C2A460] shadow-md mx-auto bg-slate-100" />
          </div>
          <div class="space-y-1">
            <span id="intro-agent-code" class="inline-block px-2.5 py-0.5 rounded-full bg-[#FDFBF7] border border-[#C2A460]/60 text-[#8C6D2E] text-[11px] font-bold font-mono">SW001</span>
            <h3 id="intro-agent-name" class="text-lg font-extrabold text-slate-900 leading-snug">ที่ปรึกษาอสังหาริมทรัพย์</h3>
            <p class="text-xs font-semibold text-slate-500">ที่ปรึกษาอสังหาริมทรัพย์ ศิวาทรัพย์ แอสเซท</p>
          </div>
          <p id="intro-agent-greeting" class="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-2xl p-3">
            สวัสดีค่ะ ยินดีต้อนรับสู่ศิวาทรัพย์ ยินดีให้บริการค่ะ
          </p>
          <div class="space-y-2 pt-1">
            <button type="button" onclick="closeAgentIntroModal()" class="w-full py-2.5 px-4 rounded-xl bg-[#990000] hover:bg-[#7D0000] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer">
              <i data-lucide="home" class="w-4 h-4 text-[#C2A460]"></i>
              <span>เริ่มชมทรัพย์เลย</span>
            </button>
            <div class="grid grid-cols-2 gap-2">
              <a id="intro-agent-line-btn" href="#" target="_blank" rel="noopener" class="py-2 px-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-xs shadow-xs flex items-center justify-center gap-1.5 transition active:scale-95">
                <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                <span>แอดไลน์ / ทักแชต</span>
              </a>
              <a id="intro-agent-call-btn" href="#" class="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs shadow-xs flex items-center justify-center gap-1.5 transition active:scale-95">
                <i data-lucide="phone" class="w-3.5 h-3.5 text-[#990000]"></i>
                <span>โทรติดต่อ</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Copy Share Toast -->
    <div id="toast" class="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-4 py-2 rounded-full shadow-lg opacity-0 transition-opacity pointer-events-none z-50">
      ก๊อปปี้เรียบร้อย!
    </div>
  `;

  function mountModals() {
    const root = document.getElementById('modals-root');
    if (root && !root.dataset.mounted) {
      root.innerHTML = modalHTML;
      root.dataset.mounted = 'true';
      if (window.lucide) {
        lucide.createIcons();
      }
    }
  }

  // Execute immediately if root element already exists in DOM, else await DOMContentLoaded
  if (document.getElementById('modals-root')) {
    mountModals();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountModals);
  } else {
    mountModals();
  }
})();

    function applyQuickOfferDiscount(pct) {
      if (!currentOfferProp || !currentOfferProp.price) return;
      const baseNum = parsePriceNumber(currentOfferProp.price);
      if (baseNum <= 0) return;
      const discounted = Math.round(baseNum * (1 - pct / 100));
      const inputEl = document.getElementById('offer-amount-input');
      if (inputEl) {
        inputEl.value = discounted.toLocaleString();
        formatCurrencyInput(inputEl);
        updateOfferSummaryBox();
      }
    }

window.switchProfileModalTab = function(tab) {
  ['profile', 'docs', 'score'].forEach(t => {
    const el = document.getElementById('profile-tab-' + t);
    if (el) el.classList.toggle('hidden', t !== tab);
  });
  document.querySelectorAll('.ptab-btn').forEach(btn => {
    const active = btn.dataset.ptab === tab;
    btn.classList.toggle('bg-[#990000]', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('shadow-xs', active);
    btn.classList.toggle('text-slate-600', !active);
  });
};

window.selectShareChannel = function (ch) {
  document.querySelectorAll('#share-modal .share-ch-btn').forEach(btn => {
    const active = btn.getAttribute('data-share-ch') === ch;
    btn.classList.toggle('border-2', active);
    btn.classList.toggle('border-emerald-500', active && ch === 'line');
    btn.classList.toggle('bg-emerald-50', active && ch === 'line');
    btn.classList.toggle('border-blue-500', active && ch === 'facebook');
    btn.classList.toggle('bg-blue-50', active && ch === 'facebook');
    btn.classList.toggle('border-slate-900', active && ch === 'tiktok');
    btn.classList.toggle('bg-slate-100', active && ch === 'tiktok');
    btn.classList.toggle('border-amber-500', active && ch === 'qr');
    btn.classList.toggle('bg-amber-50', active && ch === 'qr');
    btn.classList.toggle('border-slate-200', !active);
    btn.classList.toggle('bg-white', !active);
  });
  const box = document.getElementById('share-channel-btns');
  if (!box) return;
  if (ch === 'line') {
    box.innerHTML = `
      <button type="button" onclick="shareDirectToLine()" class="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition">ส่งเข้า LINE ทันที</button>
      <button type="button" onclick="copyLineCaption()" class="py-2.5 px-3 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs cursor-pointer active:scale-95 transition">ก๊อปแคปชั่น LINE</button>
    `;
  } else if (ch === 'facebook') {
    box.innerHTML = `
      <button type="button" onclick="shareDirectToFacebook()" class="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition">แชร์ไป Facebook</button>
      <button type="button" onclick="copyFacebookPost()" class="py-2.5 px-3 rounded-xl bg-white hover:bg-blue-50 text-blue-800 border border-blue-300 font-bold text-xs cursor-pointer active:scale-95 transition">ก๊อปโพสต์ขาย FB</button>
      <button type="button" onclick="generateAndCopyUniqueFbGroupPost()" class="col-span-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#990000] to-[#B91C1C] hover:from-[#7A0000] hover:to-[#990000] text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition flex items-center justify-center gap-1.5">
        <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
        <span>สุ่มแคปชันโพสต์กลุ่ม FB (ไม่ซ้ำ / กันโดนแบน)</span>
      </button>
      <div id="fb-group-caption-preview-wrap" class="hidden col-span-2 space-y-2 pt-1">
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold text-emerald-700">1) ต้นโพสต์ (ไม่มีลิงก์ — กัน FB ลดการมองเห็น):</span>
            <button type="button" onclick="copyTextToClipboard(document.getElementById('fb-group-caption-preview').value, '📋 คัดลอกต้นโพสต์แล้ว!')" class="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer">ก๊อปต้นโพสต์</button>
          </div>
          <textarea id="fb-group-caption-preview" readonly rows="4" class="w-full text-[11px] p-2 rounded-xl border border-slate-200 bg-white text-slate-700 leading-relaxed focus:outline-none"></textarea>
        </div>
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold text-blue-700">2) คอมเมนต์แรก (วางลิงก์ใต้โพสต์):</span>
            <button type="button" onclick="copyTextToClipboard(document.getElementById('fb-group-comment-preview').value, '💬 คัดลอกคอมเมนต์แรก (พร้อมลิงก์) แล้ว!')" class="px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold cursor-pointer">ก๊อปคอมเมนต์แรก</button>
          </div>
          <textarea id="fb-group-comment-preview" readonly rows="2" class="w-full text-[11px] p-2 rounded-xl border border-blue-200 bg-blue-50/40 text-slate-700 leading-relaxed focus:outline-none"></textarea>
        </div>
      </div>
    `;
  } else if (ch === 'tiktok') {
    box.innerHTML = `
      <button type="button" onclick="copyTikTokBioCaption()" class="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition">ก๊อปแคปชั่น &amp; Bio</button>
      <button type="button" onclick="copyChannelLink('web')" class="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs cursor-pointer active:scale-95 transition">คัดลอกลิงก์</button>
    `;
  } else if (ch === 'qr') {
    box.innerHTML = `
      <button type="button" onclick="if(typeof toggleQrView==='function') toggleQrView();" class="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95 transition">เปิด / สร้าง QR Code</button>
      <button type="button" onclick="copyChannelLink('web')" class="py-2.5 px-3 rounded-xl bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 font-bold text-xs cursor-pointer active:scale-95 transition">คัดลอกลิงก์เว็บ</button>
    `;
  }
  if (window.lucide) lucide.createIcons();
};

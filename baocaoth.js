/* ===================== BÁO CÁO TỔNG HỢP (11/12/2026) =====================
   Nạp khi bấm ô trang chủ (napMaCn). Dùng chung hàm của index.html: el, show, call, msgCard, retry, thongBao, errMsg, DOCX, chiaSeFile, boot, ME, CH, bbDonVi.
   - NQ : Báo cáo đánh giá kết quả thực hiện Nghị quyết Chi bộ tháng … (văn bản của Đảng, Hướng dẫn 05-HD/VPTW ngày 27/5/2026) – mẫu mau/bc_nq_cb.docx
   - BCQ: Báo cáo kết quả thực hiện nhiệm vụ Quý I, II, III / tổng kết năm (văn bản hành chính, NĐ 30/2020/NĐ-CP) – mẫu mau/bc_chuyen_mon.docx
   Máy chủ (BaoCaoTH.gs) trả số liệu tổng hợp; ở đây viết câu văn theo các báo cáo mẫu của đơn vị. Báo cáo gồm các MỤC {id, td (đề mục), nd (nội dung),
   cap (0 = PHẦN – in đậm canh giữa, 1/2 = đề mục in đậm), tu (true = tự viết từ số liệu, bấm "Lấy lại số liệu" để viết lại)}.
   Mục không tự động được chép từ báo cáo đã lưu của kỳ trước (đổi tên kỳ cho khớp). */
var BCTH={cfg:{},cur:null};
var BCTH_TEN={NQ:'Báo cáo thực hiện nghị quyết chi bộ',BCQ:'Báo cáo chuyên môn quý, năm'};

/* ---------- định dạng ---------- */
function bcSo(x,le){   // số kiểu Việt Nam: 1.234,5
  var n=Number(x)||0;
  return n.toLocaleString('vi-VN',{maximumFractionDigits:le===undefined?2:le});
}
function bcSo2(n){n=Number(n)||0;return n<10&&n>=0&&Math.floor(n)===n?'0'+n:String(n)}   // số < 10 thêm 0 (02 xã, 05 vụ)
function bcNgayVB(s){   // ngày tháng ghi trên văn bản: ngày < 10 và tháng 1, 2 thêm số 0 (HD 05-HD/VPTW, NĐ 30/2020)
  var p=String(s||'').split('-'),d=Number(p[2]),m=Number(p[1]);
  return {dd:d<10?'0'+d:String(d),mm:m<3?'0'+m:String(m),yyyy:p[0]};
}
function bcDMY(s){var p=String(s||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(s||'')}
function bcTien(d){return bcSo(d,0)+' đồng'}
function bcHa(m2){return bcSo((Number(m2)||0)/10000,4)}
function bcSoKy(so){var n=parseInt(so,10);return isNaN(n)?String(so||''):(n<10?'0'+n:String(n))}   // số văn bản < 10 thêm 0
function bcSoSanh(a,b,dv){   // so với cùng kỳ năm trước
  a=Number(a)||0;b=Number(b)||0;
  if(!b)return '';
  if(a===b)return ' (bằng cùng kỳ năm trước)';
  return ' ('+(a>b?'tăng ':'giảm ')+bcSo(Math.abs(a-b))+(dv?' '+dv:'')+' so với cùng kỳ năm trước)';
}

/* ---------- kỳ báo cáo ---------- */
function bcKyNQ(ky){var p=ky.split('-');return {y:Number(p[0]),m:Number(p[1])}}
function bcKyThem(ky,n){var k=bcKyNQ(ky),d=new Date(k.y,k.m-1+n,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)}
function bcKyTen(loai,ky){
  if(loai==='NQ'){var k=bcKyNQ(ky);return 'tháng '+k.m+' năm '+k.y}
  var p=ky.split('-');return p[1]==='N'?'năm '+p[0]:'Quý '+({Q1:'I',Q2:'II',Q3:'III'})[p[1]]+' năm '+p[0];
}
function bcKySau(loai,ky){   // kỳ tiếp theo (phần phương hướng)
  if(loai==='NQ')return bcKyTen('NQ',bcKyThem(ky,1));
  var p=ky.split('-'),y=Number(p[0]);
  if(p[1]==='N')return 'năm '+(y+1);
  return p[1]==='Q3'?'Quý IV năm '+y:'Quý '+({Q1:'II',Q2:'III'})[p[1]]+' năm '+y;
}
function bcKyMacDinh(loai,homNay){
  var y=Number(homNay.slice(0,4)),m=Number(homNay.slice(5,7));
  if(loai==='NQ'){var d=new Date(y,m-2,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)}   // tháng vừa qua
  if(m===12)return y+'-N';                    // tháng 12: báo cáo năm
  if(m<=1)return (y-1)+'-N';
  if(m<=4)return y+'-Q1';if(m<=7)return y+'-Q2';if(m<=10)return y+'-Q3';return y+'-N';
}

/* ---------- thông tin chung (lưu ở máy chủ, dùng cho mọi kỳ) ---------- */
function bcChMacDinh(loai,r){
  var bt=(r.nguoi||[]).filter(function(x){return /hạt trưởng|bí thư/i.test(x.cv||'')})[0];
  var don=bbDonVi();
  if(loai==='NQ')return {capTren:'ĐẢNG BỘ XÃ TƯƠNG DƯƠNG',chiBo:'CHI BỘ HẠT KIỂM LÂM',tenChiBo:'Chi bộ '+don,kyHieu:'CBKL',diaDanh:'Tương Dương',
    quyenKy:'T/M CHI BỘ',chucVu:'BÍ THƯ',nguoiKy:bt?bt.ten:'',noiNhan:'- Cấp ủy Chi bộ;\n- Các đảng viên trong Chi bộ;\n- Lưu: CBKL.'};
  return {coQuanCT:String(CH.CO_QUAN_CHU_QUAN||'Chi cục Lâm nghiệp và Kiểm lâm Nghệ An').toLocaleUpperCase('vi'),donVi:don.toLocaleUpperCase('vi'),tenDonVi:don,
    capTren:CH.CO_QUAN_CHU_QUAN||'Chi cục Lâm nghiệp và Kiểm lâm Nghệ An',kyHieu:'HKL',diaDanh:'Tương Dương',quyenKy:'',chucVu:'HẠT TRƯỞNG',nguoiKy:bt?bt.ten:'',
    noiNhan:'- Chi cục Lâm nghiệp và Kiểm lâm (b/c);\n- Đảng ủy, UBND các xã trên địa bàn;\n- Lưu: VT.'};
}
function bcCh(loai){var r=BCTH.cfg[loai]||{};return Object.assign(bcChMacDinh(loai,r),r.cauHinh||{})}

/* ===================== VÀO CHỨC NĂNG ===================== */
function bcthHome(loai){
  try{localStorage.setItem('qlct_bcth_loai',loai)}catch(e){}   // 16/12/2026: một ô "Báo cáo tổng hợp" – nhớ loại đang xem
  show([bcthTab(loai),msgCard('Đang tải…')],bcthVe(loai));
  call(loai+'_CAUHINH',{}).then(function(r){
    if(!r||!r.ok){show([msgCard((r&&r.message)||'Lỗi',true,[retry(function(){bcthHome(loai)})])],bcthVe(loai));return}
    BCTH.cfg[loai]=r;bcthDs(loai);
  }).catch(function(e){show([msgCard('Lỗi: '+errMsg(e),true,[retry(function(){bcthHome(loai)})])],bcthVe(loai))});
}
/* 16/12/2026: hai loại báo cáo chung một ô trang chủ – thanh chọn loại (chỉ hiện loại người dùng được dùng) */
function bcthVe(loai){return function(){if(window.bcthMenu)bcthMenu(loai);else boot()}}   /* 30/12/2026: quay lại menu Báo cáo tổng hợp */
function bcthTab(loai){
  return null;   /* 30/12/2026: bỏ thanh chọn loại – đã có menu 1, 2, 3 */
  var rg=(window.ME&&ME.rieng)||{},ds=[['NQ','🏛️ NQ chi bộ (tháng)'],['BCQ','📑 Chuyên môn quý, năm']].filter(function(x){return rg[x[0]]});
  if(ds.length<2)return null;
  return el('div',{class:'tabs'},ds.map(function(x){return el('button',{class:x[0]===loai?'on':'',text:x[1],onclick:function(){if(x[0]!==loai)bcthHome(x[0])}})}));
}
function bcthDs(loai){
  var r=BCTH.cfg[loai],ky=bcKyMacDinh(loai,r.homNay),chon=el('div',{}),khung=el('div',{class:'card'});
  function veChon(){
    chon.innerHTML='';
    if(loai==='NQ'){
      var nhan=el('b',{text:'Tháng '+bcKyNQ(ky).m+'/'+bcKyNQ(ky).y});
      chon.appendChild(el('div',{class:'cbnav'},[el('button',{class:'s',text:'‹',onclick:function(){ky=bcKyThem(ky,-1);veChon()}}),nhan,
        el('button',{class:'s',text:'›',onclick:function(){if(bcKyThem(ky,1).slice(0,7)<=r.homNay.slice(0,7)){ky=bcKyThem(ky,1);veChon()}}})]));
    }else{
      var y=Number(ky.slice(0,4)),nam=el('select',{},[]);
      for(var i=Number(r.homNay.slice(0,4));i>=Number(r.homNay.slice(0,4))-4;i--)nam.appendChild(el('option',{value:String(i),text:'Năm '+i}));
      nam.value=String(y);nam.onchange=function(){ky=nam.value+ky.slice(4);veChon()};
      chon.appendChild(nam);
      chon.appendChild(el('div',{class:'btns'},[['Q1','Quý I'],['Q2','Quý II'],['Q3','Quý III'],['N','Cả năm']].map(function(q){
        return el('button',{class:ky.slice(5)===q[0]?'p':'s',text:q[1],onclick:function(){ky=ky.slice(0,4)+'-'+q[0];veChon()}});
      })));
    }
    chon.appendChild(el('button',{class:'p',style:'width:100%;margin-top:8px',text:'📝 Mở báo cáo '+bcKyTen(loai,ky),onclick:function(){bcthMo(loai,ky)}}));
  }
  veChon();
  var ds=el('div',{});
  if(!r.ds.length)ds.appendChild(el('p',{class:'mut',text:'Chưa có báo cáo nào được lưu.'}));
  r.ds.forEach(function(x){
    ds.appendChild(el('div',{class:'item',style:'cursor:pointer',onclick:function(){bcthMo(loai,x.ky)}},[
      el('div',{style:'font-weight:bold',text:'Báo cáo '+bcKyTen(loai,x.ky)+(x.so?' – số '+x.so:'')}),
      el('div',{class:'mut',text:'Lưu lúc '+x.luc.replace(/(\d{4})-(\d\d)-(\d\d)/,'$3/$2/$1')+(x.boi?' · '+x.boi:'')})]));
  });
  show([bcthTab(loai),el('div',{class:'card'},[el('p',{class:'hello',text:loai==='NQ'?'🏛️ Báo cáo thực hiện nghị quyết chi bộ':'📑 Báo cáo chuyên môn quý, năm'}),
      el('div',{class:'hint',text:loai==='NQ'?'Báo cáo đánh giá kết quả thực hiện Nghị quyết Chi bộ của tháng đã chọn (thường lập đầu tháng sau, trước kỳ sinh hoạt). Phần nhiệm vụ chuyên môn tự tổng hợp từ nhật ký công tác, số liệu tháng, văn bản và nhiệm vụ; trình bày theo thể thức văn bản của Đảng (Hướng dẫn 05-HD/VPTW).'
        :'Báo cáo kết quả thực hiện nhiệm vụ Quý I, II, III hoặc tổng kết năm và phương hướng kỳ tới. Số liệu tự tổng hợp từ nhật ký công tác, số liệu tháng, văn bản, nhiệm vụ; trình bày theo thể thức văn bản hành chính (Nghị định 30/2020/NĐ-CP).'}),
      chon]),
    el('div',{class:'card'},[el('p',{class:'hello',text:'Báo cáo đã lưu'}),ds]),
    el('div',{class:'card'},[el('button',{class:'s',style:'width:100%',text:'⚙️ Thông tin chung (tên cơ quan, người ký, nơi nhận)',onclick:function(){bcthChForm(loai)}})])],bcthVe(loai));
}

/* ---------- thông tin chung ---------- */
function bcthChForm(loai){
  var ch=bcCh(loai),o={},msg=el('div',{});
  function o1(k,nhan,goi,dai){var i=el(dai?'textarea':'input',dai?{rows:4}:{type:'text'});i.value=ch[k]||'';o[k]=i;return el('label',{},[el('span',{text:nhan}),i,goi?el('div',{class:'hint',text:goi}):null])}
  var f=loai==='NQ'?[o1('capTren','Cơ quan cấp trên trực tiếp (in hoa)','VD: ĐẢNG BỘ XÃ TƯƠNG DƯƠNG'),o1('chiBo','Tên chi bộ (in hoa)','VD: CHI BỘ HẠT KIỂM LÂM'),
      o1('tenChiBo','Tên chi bộ dùng trong câu văn','VD: Chi bộ Hạt Kiểm lâm Tương Dương'),o1('kyHieu','Ký hiệu của chi bộ trong số văn bản','VD: CBKL → Số 85-BC/CBKL'),
      o1('diaDanh','Địa danh ghi ngày tháng'),o1('quyenKy','Thẩm quyền ký','T/M CHI BỘ'),o1('chucVu','Chức vụ người ký','BÍ THƯ hoặc PHÓ BÍ THƯ'),o1('nguoiKy','Họ tên người ký'),
      o1('noiNhan','Nơi nhận (mỗi nơi một dòng, bắt đầu bằng "- ", kết thúc ";", dòng cuối ".")','',true)]
    :[o1('coQuanCT','Cơ quan chủ quản (in hoa)'),o1('donVi','Tên đơn vị (in hoa)'),o1('tenDonVi','Tên đơn vị dùng trong câu văn'),o1('capTren','Cơ quan nhận báo cáo (trong câu kết)','VD: Chi cục Lâm nghiệp và Kiểm lâm Nghệ An'),
      o1('kyHieu','Ký hiệu đơn vị trong số văn bản','VD: HKL → Số: 12/BC-HKL'),o1('diaDanh','Địa danh ghi ngày tháng'),o1('quyenKy','Thẩm quyền ký (để trống nếu thủ trưởng ký)','VD: KT. HẠT TRƯỞNG'),
      o1('chucVu','Chức vụ người ký','VD: HẠT TRƯỞNG hoặc PHÓ HẠT TRƯỞNG'),o1('nguoiKy','Họ tên người ký'),o1('noiNhan','Nơi nhận (mỗi nơi một dòng)','',true)];
  var nut=el('button',{class:'p',style:'width:100%',text:'💾 Lưu thông tin chung'});
  nut.onclick=function(){
    var c={};Object.keys(o).forEach(function(k){c[k]=String(o[k].value||'').trim()});
    nut.disabled=true;
    call(loai+'_LUU_CH',{cauHinh:c}).then(function(x){nut.disabled=false;
      if(!x||!x.ok){msg.innerHTML='';msg.appendChild(el('div',{class:'err',text:(x&&x.message)||'Lỗi'}));return}
      BCTH.cfg[loai].cauHinh=c;thongBao(x.message);bcthDs(loai);
    }).catch(function(e){nut.disabled=false;msg.innerHTML='';msg.appendChild(el('div',{class:'err',text:errMsg(e)}))});
  };
  show([el('div',{class:'card'},[el('p',{class:'hello',text:'Thông tin chung – '+BCTH_TEN[loai]})].concat(f,[nut,msg]))],function(){bcthDs(loai)});
}

/* ===================== MỞ / TẠO BÁO CÁO CỦA MỘT KỲ ===================== */
function bcthMo(loai,ky){
  show([msgCard('Đang tải báo cáo '+bcKyTen(loai,ky)+'…')],function(){bcthDs(loai)});
  call(loai+'_LAY',{ky:ky}).then(function(r){
    if(!r||!r.ok)throw new Error((r&&r.message)||'Lỗi');
    if(r.data){BCTH.cur={loai:loai,ky:ky,bc:r.data,daLuu:r.luc};bcthSua();return}
    return call(loai+'_SOLIEU',{ky:ky}).then(function(s){
      if(!s||!s.ok)throw new Error((s&&s.message)||'Lỗi tổng hợp số liệu');
      BCTH.cur={loai:loai,ky:ky,bc:bcTaoMoi(loai,ky,s,r.truoc),daLuu:''};bcthSua();
    });
  }).catch(function(e){show([msgCard('Lỗi: '+errMsg(e),true,[retry(function(){bcthMo(loai,ky)})])],function(){bcthDs(loai)})});
}
/* báo cáo mới: mục tự động viết từ số liệu; mục khác lấy từ báo cáo đã lưu kỳ trước (nếu có), không thì lấy nội dung mặc định */
function bcTaoMoi(loai,ky,s,truoc){
  var cfg=BCTH.cfg[loai],homNay=cfg.homNay,ch=bcCh(loai);
  var muc=loai==='NQ'?nqMuc(ky,s,ch):bcqMuc(ky,s,ch);
  if(truoc&&truoc.data&&Array.isArray(truoc.data.muc)){
    var tenCu=truoc.data.kyTen||bcKyTen(loai,truoc.ky),sauCu=truoc.data.kySau||bcKySau(loai,truoc.ky),ten=bcKyTen(loai,ky),sau=bcKySau(loai,ky);
    muc.forEach(function(m){
      if(m.tu)return;
      var c=truoc.data.muc.filter(function(x){return x.id===m.id})[0];
      if(c&&String(c.nd||'').trim())m.nd=bcDoiKy(c.nd,[[sauCu,sau],[tenCu,ten]],loai,truoc.ky,ky);
    });
  }
  // số văn bản: tiếp theo số đã lưu gần nhất (người dùng sửa lại theo sổ văn bản)
  var so='';
  return {ky:ky,kyTen:bcKyTen(loai,ky),kySau:bcKySau(loai,ky),so:so,ngay:homNay,trichYeu:bcTrichYeu(loai,ky),muc:muc,taoLuc:homNay};
}
/* đổi tên kỳ trong văn bản chép từ kỳ trước: "Quý I năm 2026" → "Quý II năm 2026", "tháng 10/2026" → "tháng 11/2026" */
function bcDoiKy(t,cap,loai,kyCu,kyMoi){
  t=String(t||'');
  var tam=[];
  cap.forEach(function(c,i){if(c[0]&&c[0]!==c[1]){var k='\u0001'+i+'\u0001';t=t.split(c[0]).join(k);tam.push([k,c[1]])}});
  if(loai==='NQ'){
    var a=bcKyNQ(kyCu),b=bcKyNQ(kyMoi);
    var re=new RegExp('(tháng\\s+)0?'+a.m+'(\\s*[\\/\\-–]\\s*|\\s+năm\\s+)'+a.y,'gi');
    t=t.replace(re,function(_,x,y){return x+b.m+y+b.y});
  }
  tam.forEach(function(x){t=t.split(x[0]).join(x[1])});
  return t;
}
function bcTrichYeu(loai,ky){
  if(loai==='NQ')return 'đánh giá kết quả thực hiện Nghị quyết Chi bộ '+bcKyTen('NQ',ky);
  var ten=bcKyTen('BCQ',ky),sau=bcKySau('BCQ',ky);
  return ky.slice(5)==='N'?'Tổng kết đánh giá kết quả thực hiện nhiệm vụ '+ten+'\nvà phương hướng, nhiệm vụ trọng tâm '+sau
    :'Kết quả thực hiện nhiệm vụ '+ten+'\nvà phương hướng, nhiệm vụ trọng tâm '+sau;
}

/* ===================== NỘI DUNG: BÁO CÁO THỰC HIỆN NGHỊ QUYẾT CHI BỘ ===================== */
/* Nhóm văn bản theo lĩnh vực (theo ký hiệu và trích yếu) để đưa vào đúng mục */
var BC_KT=/diễn biến|dbr|chi trả|dvmtr|erpa|hỗ trợ bảo vệ rừng|kinh phí hỗ trợ|khoanh nuôi|trồng rừng|quy hoạch|3 loại rừng|ba loại rừng|lâm sinh|giống|khai thác rừng trồng|nghiệm thu|giao rừng|giao đất|chương trình|dự án|1719|809|tái sinh/i;
var BC_NV=/cán bộ|công chức|viên chức|lương|con dấu|thi đua|khen thưởng|tham nhũng|tiêu cực|lãng phí|ứng xử|xung đột lợi ích|ioffice|xếp loại|tài chính|tài sản|dự toán|kế toán|quyết toán|nội quy|quy chế (làm việc|chi tiêu|dân chủ)|nghỉ phép|đảng|công đoàn|đoàn thanh niên|cải cách hành chính|chuyển đổi số/i;
/* 30/12/2026: văn bản ghi rõ bộ phận/lĩnh vực (nhật ký "Tham mưu văn bản") → mục theo bộ phận: Pháp chế → 3, Kỹ thuật → 4, Hành chính → 5;
   văn bản cũ chưa có bộ phận: đoán theo số ký hiệu, trích yếu như trước */
function bcNhomVb(v){
  var bp=String(v.bp||'');
  if(bp==='Pháp chế')return 'pc';if(bp==='Kỹ thuật')return 'kt';if(bp==='Hành chính')return 'nv';
  var kh=String(v.so||'').toUpperCase(),t=String(v.ty||'');
  if(/-KT\b|\/KT\b/.test(kh)||BC_KT.test(t))return 'kt';
  if(/-TCHC|-VP\b|-HC\b|-TC\b/.test(kh)||BC_NV.test(t))return 'nv';
  return 'pc';
}
var BC_LOAI_VB={BC:'Báo cáo',QĐ:'Quyết định',QD:'Quyết định',KH:'Kế hoạch',TTR:'Tờ trình',TB:'Thông báo',GM:'Giấy mời',BB:'Biên bản',PA:'Phương án',CTR:'Chương trình',HD:'Hướng dẫn',CT:'Chỉ thị',QC:'Quy chế',GXN:'Giấy xác nhận',GUQ:'Giấy ủy quyền'};
function bcDongVb(v){
  var so=String(v.so||'').trim(),m=/^\s*(\d+[a-zđ]?)\s*\/\s*([^\-\/\s]+)\s*-/i.exec(so),loai='Công văn';
  if(m){var k=m[2].toUpperCase();loai=BC_LOAI_VB[k]||(k==='HKL'?'Công văn':k)}
  var ty=String(v.ty||'').trim().replace(/\.$/,'');
  if(ty&&loai==='Công văn'&&!/^(v\/v|về việc|về)\b/i.test(ty))ty='về việc '+ty.charAt(0).toLowerCase()+ty.slice(1);
  return '+ '+loai+' số '+so+(v.ngay?' ngày '+bcDMY(v.ngay):'')+(ty?' '+ty:'')+';';
}
function bcDsVb(ds){return ds.map(bcDongVb).join('\n').replace(/;$/,'.')}

function nqMuc(ky,s,ch){
  var k=bcKyNQ(ky),t='tháng '+k.m+'/'+k.y,S=s.s,LK=s.lk,tenCb=ch.tenChiBo||('Chi bộ '+bbDonVi());
  /* 30/12/2026: báo cáo NQ chi bộ chỉ ghi nhận văn bản của Hạt Kiểm lâm (bỏ văn bản UBND xã ban hành) */
  var vb={pc:[],kt:[],nv:[]};(S.vb||[]).filter(function(v){return String(v.cq||'').indexOf('UBND xã')!==0&&v.bp!=='Công tác Đảng'}).forEach(function(v){vb[bcNhomVb(v)].push(v)});
  var M=[];
  M.push({id:'mo',cap:-1,td:'',tu:true,nd:tenCb+' đánh giá kết quả thực hiện Nghị quyết Chi bộ tháng '+k.m+' năm '+k.y+' như sau:'});
  M.push({id:'xdd',cap:1,td:'I. Công tác xây dựng Đảng.',nd:[
    '- Làm tốt công tác giáo dục chính trị, tư tưởng cho cán bộ, đảng viên. Tất cả cán bộ, công chức, đảng viên có tư tưởng chính trị vững vàng, yên tâm công tác và hoàn thành tốt các nhiệm vụ được giao.',
    '- Thực hiện tốt công tác tuyên truyền và kỷ niệm các ngày lễ lớn trong tháng.',
    '- Quán triệt đầy đủ, kịp thời các văn bản của Đảng, Nhà nước và các ban ngành cấp trên đến cán bộ, đảng viên.',
    '- Thực hiện các chế độ báo cáo Đảng đầy đủ, đúng quy định.'].join('\n')});
  M.push({id:'cm',cap:1,td:'II. Thực hiện nhiệm vụ chuyên môn.',nd:'',tu:true});
  // 1. Chỉ thị 13
  var tt=S.tt,l1=['- Thực hiện báo cáo theo Đề án triển khai thực hiện Chỉ thị số 13-CT/TW, Kiểm lâm địa bàn đã bám sát công tác kiểm tra, báo cáo, đánh giá hoạt động của các lực lượng bảo vệ rừng.'];
  if(tt.tong)l1.push('- Các lực lượng bảo vệ rừng của các chủ rừng là tổ chức Nhà nước trên các địa bàn đã thực hiện nghiêm túc việc tuần tra, kiểm tra rừng và thực hiện báo cáo đầy đủ. Trong tháng Kiểm lâm địa bàn, lực lượng bảo vệ rừng của các chủ rừng là tổ chức nhà nước, chính quyền xã đã tăng cường công tác tuần tra, kiểm tra rừng được '+bcSo(tt.tong)+' đợt'+(tt.tong_ng?' với sự tham gia của '+bcSo(tt.tong_ng)+' lượt người':'')+
    ' (Kiểm lâm địa bàn '+bcSo(tt.kl)+' đợt'+(tt.xa?'; UBND xã, cộng đồng '+bcSo(tt.xa)+' đợt':'')+(tt.cr?'; chủ rừng '+bcSo(tt.cr)+' đợt':'')+').');
  else l1.push('- Trong tháng chưa có số liệu tuần tra, kiểm tra rừng của các lực lượng (chưa ghi nhật ký / số liệu tháng).');
  M.push({id:'ct13',cap:2,td:'1. Thực hiện Đề án thực hiện Chỉ thị số 13-CT/TW.',tu:true,nd:l1.join('\n')});
  // 2. tuyên truyền, tuần tra
  var pl=S.pl,l2=[];
  l2.push('**2.1. Về công tác tuyên truyền');
  if(pl.kl)l2.push('- Công tác tuyên truyền pháp luật: trong tháng Kiểm lâm địa bàn đã phối hợp UBND xã thực hiện '+bcSo(pl.kl)+' đợt tuyên truyền pháp luật'+(pl.soXa?' tại '+bcSo2(pl.soXa)+' xã'+(pl.dsXa&&pl.dsXa.length?' ('+pl.dsXa.join(', ')+')':''):'')+(pl.kl_ng?' thu hút '+bcSo(pl.kl_ng)+' người tham gia':'')+'.');
  else l2.push('- Công tác tuyên truyền pháp luật: trong tháng chưa tổ chức hội nghị tuyên truyền pháp luật tại thôn, bản.');
  if(pl.xa||pl.cr)l2.push('- UBND các xã, cộng đồng và chủ rừng tự tổ chức '+bcSo(pl.xa+pl.cr)+' đợt tuyên truyền'+((pl.xa_ng+pl.cr_ng)?' với '+bcSo(pl.xa_ng+pl.cr_ng)+' lượt người tham gia':'')+'.');
  if(S.fp)l2.push('- Xây dựng được '+bcSo2(S.fp)+' bản tin trên trang fanpage của đơn vị với các nội dung về hoạt động chuyên môn, hướng dẫn thủ tục hành chính trong lĩnh vực lâm nghiệp.');
  if(S.th.lop)l2.push('- Tổ chức '+bcSo2(S.th.lop)+' lớp tập huấn cho lực lượng khác'+(S.th.ng?' với '+bcSo(S.th.ng)+' người tham gia':'')+'.');
  l2.push('**2.2. Về công tác chống chặt phá rừng trái phép');
  l2.push('Về công tác tuần tra, kiểm tra rừng: Trong tháng Kiểm lâm địa bàn phối hợp UBND các xã, các đơn vị chủ rừng tổ chức tuần tra, kiểm tra rừng được '+bcSo(tt.kl)+' đợt'+(tt.kl_ng?' với '+bcSo(tt.kl_ng)+' lượt người tham gia':'')+(tt.soXa?' trên địa bàn '+bcSo2(tt.soXa)+' xã':'')+'.');
  if(S.pc_dot)l2.push('- Kiểm tra công tác phòng cháy, chữa cháy rừng: '+bcSo(S.pc_dot)+' đợt.');
  if(S.kc_dot)l2.push('- Kiểm tra cơ sở chế biến, kinh doanh lâm sản, nuôi động vật rừng: '+bcSo(S.kc_dot)+' đợt'+(S.kc_bb?', lập '+bcSo(S.kc_bb)+' biên bản':'')+'.');
  M.push({id:'ccp',cap:2,td:'2. Công tác chống chặt phá rừng trái phép, tuyên truyền pháp luật.',tu:true,nd:l2.join('\n')});
  // 3. pháp chế
  var vp=S.vp,lvp=LK.vp,l3=[];
  if(vb.pc.length){l3.push('Chỉ đạo chuyên môn ban hành các văn bản:');l3.push(bcDsVb(vb.pc))}
  l3.push(vp.vu?'- Kết quả đấu tranh xử lý vi phạm hành chính: Trong '+t+' xử lý '+bcSo2(vp.vu)+' vụ vi phạm về lĩnh vực lâm nghiệp'+(vp.tien?', thu nộp ngân sách nhà nước '+bcTien(vp.tien):'')+'.'
    :'- Kết quả đấu tranh xử lý vi phạm hành chính: Trong '+t+' không phát sinh vụ vi phạm phải xử lý.');
  if(lvp.vu)l3.push('Lũy kế từ đầu năm đến nay: Xử lý '+bcSo2(lvp.vu)+' vụ vi phạm'+(lvp.m3?', lâm sản tịch thu '+bcSo(lvp.m3,3)+' m3 gỗ các loại':'')+(lvp.m2?', diện tích rừng bị thiệt hại là '+bcHa(lvp.m2)+' ha':'')+'.'+(lvp.tien?' Tổng tiền phạt đã thu nộp ngân sách nhà nước '+bcTien(lvp.tien)+'.':''));
  if(S.bk)l3.push('- Công tác xác nhận nguồn gốc lâm sản: Trong tháng, đã tiếp nhận và xử lý '+bcSo2(S.bk)+' hồ sơ trên hệ thống dịch vụ công.');
  if(S.tb)l3.push('- Tiếp nhận và xử lý '+bcSo2(S.tb)+' tin báo về hành vi vi phạm pháp luật lâm nghiệp.');
  if(S.tcd)l3.push('- Tiếp công dân: '+bcSo2(S.tcd)+' lượt.');
  M.push({id:'pc',cap:2,td:'3. Công tác pháp chế.',tu:true,nd:l3.join('\n')});
  // 4. DVMTR, DBR, chương trình
  var l4=[];
  if(vb.kt.length){l4.push('Chỉ đạo chuyên môn ban hành các văn bản:');l4.push(bcDsVb(vb.kt))}
  if(S.dbr.lo||S.dbr.dt)l4.push('- Theo dõi, cập nhật diễn biến rừng (ngoại nghiệp): '+bcSo(S.dbr.lo)+' lô, diện tích '+bcSo(S.dbr.dt,4)+' ha.');
  if(S.dbr.nn_lo||S.dbr.nn)l4.push('- Cập nhật kết quả theo dõi diễn biến rừng lên phần mềm (nội nghiệp): '+bcSo(S.dbr.nn_lo)+' lô, diện tích '+bcSo(S.dbr.nn,4)+' ha.');
  if(S.kn_dt)l4.push('- Rà soát, thực hiện khoanh nuôi xúc tiến tái sinh tự nhiên: '+bcSo(S.kn_dt,4)+' ha.');
  if(S.cm_dt)l4.push('- Kiểm tra, giám sát chuyển mục đích sử dụng rừng: '+bcSo(S.cm_dt,4)+' ha.');
  if(S.tr.rung||S.tr.ph)l4.push('- Trồng rừng tập trung: '+bcSo(S.tr.rung+S.tr.ph,2)+' ha'+(S.tr.ph?' (rừng sản xuất '+bcSo(S.tr.rung,2)+' ha, phòng hộ, đặc dụng '+bcSo(S.tr.ph,2)+' ha)':'')+(S.tr.cay?'; trồng cây phân tán '+bcSo(S.tr.cay,0)+' cây':'')+'.');
  if(S.kt.rt||S.kt.cay)l4.push('- Khai thác gỗ rừng trồng: '+bcSo(S.kt.rt+S.kt.cay,2)+' m3.');
  (S.ctCt||[]).forEach(function(c){
    var x=[];if(c.hg_tien)x.push('hộ gia đình '+bcTien(c.hg_tien));if(c.cd_tien)x.push('cộng đồng '+bcTien(c.cd_tien));
    if(x.length)l4.push('- Chi trả '+(c.ct==='Chưa ghi chương trình'?'tiền bảo vệ rừng':c.ct)+': '+x.join(', ')+'.');
  });
  if(!l4.length)l4.push('- Chỉ đạo các địa bàn tham mưu UBND các xã thực hiện các chính sách hỗ trợ bảo vệ rừng, theo dõi diễn biến rừng theo kế hoạch.');
  M.push({id:'kt',cap:2,td:'4. Thực hiện chính sách chi trả DVMTR, theo dõi DBR, các chương trình, dự án phát triển rừng.',tu:true,nd:l4.join('\n')});
  // 5. nội vụ
  var l5=['- Đảng viên trong chi bộ thực hiện tốt kỷ luật, kỷ cương hành chính trong cơ quan, từ văn phòng Hạt đến các trạm: giờ giấc, ý thức kỷ luật, trang phục, tư cách, tác phong khi làm việc với chính quyền, với nhân dân theo Chỉ thị 17-CT/TU của Ban Thường vụ Tỉnh ủy, Chỉ thị 26/CT-TTg của Thủ tướng Chính phủ.'];
  if(vb.nv.length){l5.push('- Ban hành các văn bản:');l5.push(bcDsVb(vb.nv))}
  var nv=S.nv;
  if(nv.tong)l5.push('- Kết quả thực hiện nhiệm vụ được giao có hạn trong tháng: '+bcSo2(nv.tong)+' nhiệm vụ, trong đó hoàn thành đúng hạn '+bcSo2(nv.ht)+(nv.cham?', hoàn thành chậm '+bcSo2(nv.cham):'')+(nv.chua?', chưa hoàn thành '+bcSo2(nv.chua):'')+(nv.dang?', đang thực hiện '+bcSo2(nv.dang):'')+'.');
  M.push({id:'nv',cap:2,td:'5. Công tác nội vụ và một số nhiệm vụ khác.',tu:true,nd:l5.join('\n')});
  M.push({id:'dg',cap:1,td:'III. Đánh giá chung:',nd:'- Trong tháng, Cấp ủy, Lãnh đạo Hạt, các bộ phận chuyên môn và Kiểm lâm địa bàn cơ bản đã thực hiện tốt các nhiệm vụ theo kế hoạch.\nNhìn chung trong tháng, việc triển khai thực hiện nhiệm vụ chính trị đạt hiệu quả.'});
  M.push({id:'kn',cap:1,td:'IV. Đề xuất, kiến nghị:',nd:'Không./.'});
  return M;
}

/* ===================== NỘI DUNG: BÁO CÁO CHUYÊN MÔN QUÝ, NĂM ===================== */
function bcqMuc(ky,s,ch){
  var S=s.s,C=s.cu,LK=s.lk,nam=ky.slice(5)==='N',ten=bcKyTen('BCQ',ky),sau=bcKySau('BCQ',ky),trong=nam?'Trong năm':'Trong quý',don=ch.tenDonVi||bbDonVi();
  var M=[],T=function(id,cap,td,nd,tu){M.push({id:id,cap:cap,td:td,nd:nd||'',tu:!!tu})};
  T('p1',0,'PHẦN 1\nKẾT QUẢ THỰC HIỆN NHIỆM VỤ '+ten.toLocaleUpperCase('vi'),'',true);
  T('dd',1,'I. ĐẶC ĐIỂM TÌNH HÌNH CHUNG',[
    '- '+don+' được giao quản lý địa bàn '+bcSo2((s.xa||[]).length)+' xã: '+(s.xa||[]).join(', ')+'; tổng diện tích tự nhiên … ha, diện tích đất có rừng … ha (rừng tự nhiên … ha, rừng trồng … ha); tỷ lệ che phủ rừng đạt …%.',
    '- Đơn vị hiện có '+bcSo2(s.canBo)+' cán bộ, công chức; bộ máy gồm Ban lãnh đạo Hạt, bộ phận tổng hợp, các Trạm và Tổ Kiểm lâm địa bàn.'].join('\n'));
  T('tl',2,'1. Thuận lợi',[
    '- Hệ thống pháp luật về lâm nghiệp ngày càng hoàn thiện; Nhà nước ban hành nhiều chính sách hỗ trợ bảo vệ và phát triển rừng như chi trả dịch vụ môi trường rừng, Thỏa thuận chi trả giảm phát thải khí nhà kính vùng Bắc Trung Bộ (ERPA), các chương trình hỗ trợ bảo vệ rừng, tạo điều kiện phát triển kinh tế - xã hội, đồng thời góp phần bảo vệ, phát triển bền vững tài nguyên rừng trên địa bàn.',
    '- Đề án triển khai thực hiện Chỉ thị số 13-CT/TW ngày 12/01/2017 của Ban Bí thư Trung ương Đảng về tăng cường sự lãnh đạo của Đảng đối với công tác quản lý, bảo vệ và phát triển rừng được triển khai có hiệu quả, đặc biệt là sự vào cuộc của cấp ủy, chính quyền các xã.',
    '- Luôn nhận được sự quan tâm chỉ đạo của Chi cục Lâm nghiệp và Kiểm lâm, Đảng ủy, UBND các xã trong việc triển khai thực hiện nhiệm vụ bảo vệ và phát triển rừng.',
    '- Nhân dân và chủ rừng quan tâm bảo vệ tốt diện tích rừng được giao, chủ động thực hiện các biện pháp phòng cháy, chủ động báo tin tố giác các hành vi phá rừng, khai thác lâm sản trái phép.',
    '- Nội bộ cơ quan đoàn kết, cán bộ, công chức nhiệt tình, trách nhiệm với công việc được giao.'].join('\n'));
  T('kk',2,'2. Khó khăn',[
    '- Địa bàn rộng, địa hình phức tạp, rừng có trữ lượng tập trung ở vùng sâu, vùng xa, các xã biên giới và vùng giáp ranh nên khó khăn trong công tác quản lý, bảo vệ rừng.',
    '- Định mức hỗ trợ bảo vệ rừng còn thấp, chưa đáp ứng nhu cầu đời sống của người dân; diện tích đất canh tác hạn chế dẫn đến nguy cơ phá rừng, lấn chiếm đất lâm nghiệp.',
    '- Nhận thức pháp luật của một bộ phận người dân vùng sâu, vùng xa còn hạn chế, đời sống còn nhiều khó khăn, hoạt động sản xuất phụ thuộc nhiều vào rừng.',
    '- Lực lượng Kiểm lâm địa bàn, lực lượng bảo vệ rừng chuyên trách của các chủ rừng còn thiếu về số lượng; áp lực công việc lớn.'].join('\n'));
  T('kq',1,'II. KẾT QUẢ THỰC HIỆN NHIỆM VỤ '+ten.toLocaleUpperCase('vi'),'',true);
  // 1. tham mưu
  var l=['- Thực hiện tốt công tác tham mưu cho cấp ủy, chính quyền địa phương trong việc xây dựng, ban hành các văn bản chỉ đạo, chương trình, kế hoạch về công tác quản lý, bảo vệ và phát triển rừng, phòng cháy, chữa cháy rừng.'];
  if(S.soVb)l.push('- '+trong+' '+don+' đã ban hành '+bcSo(S.soVb)+' văn bản để chỉ đạo, phối hợp triển khai thực hiện công tác bảo vệ và phát triển rừng'+bcSoSanh(S.soVb,C.soVb,'văn bản')+'.');
  if(S.nv.tong)l.push('- Thực hiện '+bcSo(S.nv.tong)+' nhiệm vụ được giao có hạn hoàn thành trong kỳ: hoàn thành đúng hạn '+bcSo(S.nv.ht)+(S.nv.cham?', hoàn thành chậm '+bcSo(S.nv.cham):'')+(S.nv.chua?', chưa hoàn thành '+bcSo(S.nv.chua):'')+(S.nv.dang?', đang thực hiện '+bcSo(S.nv.dang):'')+'.');
  l.push('- Chỉ đạo lực lượng Kiểm lâm địa bàn thực hiện tốt công tác tham mưu cho Đảng ủy, chính quyền cấp xã quản lý nhà nước về rừng và đất lâm nghiệp; thực hiện nhiệm vụ được giao tại Đề án triển khai thực hiện Chỉ thị số 13-CT/TW, Kết luận số 61-KL/TW.');
  T('tm',2,'1. Công tác tham mưu và chỉ đạo điều hành',l.join('\n'),true);
  T('ptr',2,'2. Công tác bảo vệ, phát triển rừng và giám sát giống cây trồng lâm nghiệp','',true);
  l=[];
  if(S.tr.rung||S.tr.ph)l.push('- Kết quả trên địa bàn đã trồng được '+bcSo(S.tr.rung+S.tr.ph,2)+' ha rừng tập trung'+(S.tr.ph?' (trồng rừng sản xuất '+bcSo(S.tr.rung,2)+' ha, trồng rừng phòng hộ, đặc dụng '+bcSo(S.tr.ph,2)+' ha)':'')+bcSoSanh(S.tr.rung+S.tr.ph,C.tr.rung+C.tr.ph,'ha')+'.');
  if(S.tr.cay)l.push('- Trồng cây phân tán: '+bcSo(S.tr.cay,0)+' cây.');
  if(S.kt.rt||S.kt.cay||S.kt.ls)l.push('- Khai thác rừng trồng: '+bcSo(S.kt.rt+S.kt.cay,2)+' m3 gỗ các loại'+(S.kt.ls?' và '+bcSo(S.kt.ls,0)+' (đơn vị tính theo loại) lâm sản ngoài gỗ':'')+bcSoSanh(S.kt.rt+S.kt.cay,C.kt.rt+C.kt.cay,'m3')+'.');
  if(S.kn_dt)l.push('- Khoanh nuôi xúc tiến tái sinh tự nhiên: '+bcSo(S.kn_dt,2)+' ha.');
  if(!l.length)l.push('- Phối hợp với các chủ rừng, UBND các xã thẩm định hồ sơ thiết kế trồng rừng, kiểm tra, giám sát công tác trồng rừng, khai thác rừng trồng trên địa bàn.');
  T('pt',3,'2.1. Công tác sử dụng, phát triển rừng',l.join('\n'),true);
  l=[];
  if(S.cg)l.push('- Trên địa bàn đã sản xuất '+bcSo(S.cg,0)+' cây giống lâm nghiệp.');
  if(S.gs.dot)l.push('- Thực hiện '+bcSo2(S.gs.dot)+' đợt giám sát chất lượng giống cây trồng lâm nghiệp'+(S.gs.bc?', '+bcSo2(S.gs.bc)+' báo cáo':'')+'.');
  if(!l.length)l.push('- Thực hiện giám sát công tác quản lý chất lượng giống cây trồng lâm nghiệp trên địa bàn theo quy định.');
  T('gs',3,'2.2. Công tác giám sát giống cây trồng lâm nghiệp',l.join('\n'),true);
  var tt=S.tt;
  l=['- Thực hiện tốt quy chế phối hợp công tác bảo vệ rừng với các lực lượng trên địa bàn như Công an, các Đồn Biên phòng và chính quyền địa phương'+(tt.tong?', tiến hành '+bcSo(tt.tong)+' đợt tuần tra rừng'+(tt.tong_ng?' với '+bcSo(tt.tong_ng)+' lượt người tham gia':'')+bcSoSanh(tt.tong,C.tt.tong,'đợt'):'')+'.',
    '- Phối hợp với các đơn vị chủ rừng là tổ chức Nhà nước và UBND các xã kiểm tra, phát hiện và xử lý vi phạm về khai thác, mua bán, vận chuyển lâm sản trái phép, xử lý nghiêm các vụ việc chặt phá rừng.'];
  T('ph',2,'3. Công tác phối hợp các đơn vị trên địa bàn',l.join('\n'),true);
  l=['- Công tác PCCCR được triển khai đồng bộ đến các xã và chủ rừng; kiện toàn Ban Chỉ đạo, thành lập các tổ đội PCCCR, tổ chức ký cam kết PCCCR, xây dựng phương án PCCCR sát với tình hình thực tế.'];
  if(S.pc_dot)l.push('- Tổ chức '+bcSo2(S.pc_dot)+' đợt kiểm tra công tác phòng cháy, chữa cháy rừng của các chủ rừng, địa phương.');
  if(S.dtpc.dot)l.push('- Tổ chức, tham gia '+bcSo2(S.dtpc.dot)+' đợt diễn tập phòng cháy, chữa cháy rừng'+(S.dtpc.ng?' với '+bcSo(S.dtpc.ng)+' người tham gia':'')+'.');
  l.push(S.ccr.ngay?'- Tình hình cháy rừng: '+trong.toLowerCase()+' các lực lượng đã tham gia chữa cháy '+bcSo(S.ccr.ngay)+' ngày'+(S.ccr.ng?' với '+bcSo(S.ccr.ng)+' lượt người':'')+'.'
    :'- Tình hình cháy rừng: '+trong.toLowerCase()+' trên địa bàn không xảy ra cháy rừng.');
  T('pccc',2,'4. Công tác phòng cháy, chữa cháy rừng',l.join('\n'),true);
  T('ccp',2,'5. Công tác chống chặt phá rừng, tuần tra bảo vệ rừng tại gốc','',true);
  var pl=S.pl;
  l=['- Tổ chức tuyên truyền pháp luật với nhiều hình thức như hội nghị tại thôn, bản, loa phát thanh, băng rôn, bản tin trên trang thông tin của đơn vị; phối hợp với các ban, ngành, đoàn thể của xã tổ chức tuyên truyền tại cộng đồng.'];
  if(pl.tong)l.push('- '+trong+' đã tổ chức '+bcSo(pl.tong)+' đợt tuyên truyền'+(pl.tong_ng?' với '+bcSo(pl.tong_ng)+' lượt người tham gia':'')+' (Kiểm lâm địa bàn phối hợp tổ chức '+bcSo(pl.kl)+' đợt'+(pl.xa||pl.cr?'; UBND xã, cộng đồng, chủ rừng tổ chức '+bcSo(pl.xa+pl.cr)+' đợt':'')+')'+bcSoSanh(pl.tong,C.pl.tong,'đợt')+'.');
  if(S.fp)l.push('- Xây dựng '+bcSo(S.fp)+' tin, bài trên trang fanpage của đơn vị.');
  if(S.th.lop)l.push('- Tổ chức '+bcSo2(S.th.lop)+' lớp tập huấn cho lực lượng khác'+(S.th.ng?' với '+bcSo(S.th.ng)+' người tham gia':'')+'.');
  T('tt1',3,'5.1. Công tác tuyên truyền pháp luật',l.join('\n'),true);
  l=['- Chỉ đạo Kiểm lâm địa bàn tăng cường bám dân, bám địa bàn, phối hợp với chính quyền cấp xã, các cơ quan đơn vị trên địa bàn thực hiện '+bcSo(tt.kl)+' đợt tuần tra, kiểm tra rừng'+(tt.kl_ng?' với '+bcSo(tt.kl_ng)+' lượt người':'')+bcSoSanh(tt.kl,C.tt.kl,'đợt')+', từ đó phát hiện, ngăn chặn sớm các hành vi vi phạm và tham mưu xử lý kịp thời.',
    '- Tăng cường cài cắm thông tin của quần chúng nhân dân, phối hợp các lực lượng đấu tranh xử lý các hành vi vi phạm lâm luật.'];
  if(S.kc_dot)l.push('- Kiểm tra '+bcSo2(S.kc_dot)+' lượt cơ sở chế biến, kinh doanh lâm sản, nuôi động vật rừng'+(S.kc_bb?', lập '+bcSo2(S.kc_bb)+' biên bản':'')+'.');
  T('tt2',3,'5.2. Công tác tuần tra bảo vệ rừng tại gốc',l.join('\n'),true);
  T('ttr',2,'6. Công tác thanh tra, pháp chế và chống buôn lậu lâm sản','',true);
  var vp=S.vp;
  l=[];
  if(S.tb)l.push('- Về tin báo của công dân: tiếp nhận và xử lý '+bcSo(S.tb)+' tin báo về hành vi vi phạm pháp luật lâm nghiệp.');
  l.push(vp.vu?'- Kết quả kiểm tra, kiểm soát chống buôn lậu lâm sản, chống chặt phá, khai thác lâm sản trái phép: phát hiện, xử lý '+bcSo2(vp.vu)+' vụ vi phạm trong lĩnh vực lâm nghiệp'+(vp.m3?', tịch thu '+bcSo(vp.m3,3)+' m3 gỗ các loại':'')+(vp.m2?', diện tích rừng bị thiệt hại '+bcHa(vp.m2)+' ha':'')+(vp.tien?'; thu nộp ngân sách nhà nước '+bcTien(vp.tien):'')+bcSoSanh(vp.vu,C.vp.vu,'vụ')+'.'
    :'- Kết quả kiểm tra, kiểm soát chống buôn lậu lâm sản, chống chặt phá, khai thác lâm sản trái phép: '+trong.toLowerCase()+' không phát sinh vụ vi phạm phải xử lý.');
  if(!nam&&LK.vp.vu&&LK.vp.vu!==vp.vu)l.push('Lũy kế từ đầu năm: xử lý '+bcSo2(LK.vp.vu)+' vụ vi phạm'+(LK.vp.tien?', thu nộp ngân sách nhà nước '+bcTien(LK.vp.tien):'')+'.');
  if(S.bk)l.push('- Xác nhận nguồn gốc lâm sản: tiếp nhận và xử lý '+bcSo(S.bk)+' hồ sơ trên hệ thống dịch vụ công.');
  l.push('Nhìn chung công tác thanh tra, pháp chế và chống buôn lậu lâm sản được tổ chức thực hiện tốt; các vụ việc được chỉ đạo kiểm tra, xử lý kịp thời, đúng quy định của pháp luật.');
  T('tr1',3,'6.1. Công tác thanh tra, pháp chế',l.join('\n'),true);
  l=['- Về tổ chức tiếp công dân: đơn vị bố trí lịch tiếp công dân định kỳ của Hạt trưởng, công khai tại trụ sở cơ quan; mọi công dân đến làm việc đều được tiếp đón, hướng dẫn, giải quyết theo quy định.'];
  l.push(S.tcd?'- '+trong+' đã tiếp '+bcSo(S.tcd)+' lượt công dân.':'- '+trong+' không có lượt công dân đến kiến nghị, phản ánh.');
  l.push('- Về tình hình đơn thư khiếu nại, tố cáo: không có đơn thư khiếu nại, tố cáo.');
  T('tr2',3,'6.2. Công tác tiếp công dân, giải quyết khiếu nại, tố cáo',l.join('\n'),true);
  T('dbr',2,'7. Công tác theo dõi diễn biến rừng, giám sát chuyển mục đích sử dụng rừng','',true);
  l=['- Chỉ đạo các chủ rừng, Kiểm lâm địa bàn cập nhật diễn biến rừng theo quy định.'];
  if(S.dbr.lo||S.dbr.dt)l.push('- Kết quả theo dõi, cập nhật ngoài thực địa: '+bcSo(S.dbr.lo)+' lô với diện tích thay đổi '+bcSo(S.dbr.dt,4)+' ha.');
  if(S.dbr.nn_lo||S.dbr.nn)l.push('- Cập nhật lên phần mềm theo dõi diễn biến rừng: '+bcSo(S.dbr.nn_lo)+' lô, diện tích '+bcSo(S.dbr.nn,4)+' ha.');
  T('db1',3,'7.1. Công tác theo dõi diễn biến rừng',l.join('\n'),true);
  T('db2',3,'7.2. Giám sát chuyển mục đích sử dụng rừng',S.cm_dt?'- Kiểm tra hiện trường, giám sát các khu vực chuyển mục đích sử dụng rừng sang mục đích khác với diện tích '+bcSo(S.cm_dt,4)+' ha.'
    :'- Phối hợp kiểm tra, giám sát việc chuyển mục đích sử dụng rừng, khai thác tận dụng lâm sản tại các dự án trên địa bàn theo quy định.',true);
  T('gr',2,'8. Công tác giao rừng, gắn với giao đất lâm nghiệp','- Phối hợp với các cơ quan liên quan, UBND các xã tham mưu giải quyết các vướng mắc trong công tác giao rừng gắn với giao đất lâm nghiệp.');
  l=[];
  (S.ctCt||[]).forEach(function(c){
    var x=[];
    if(c.hg_tien||c.hg_ng)x.push(bcSo(c.hg_ng)+' hộ gia đình, cá nhân'+(c.hg_dt?' với diện tích '+bcSo(c.hg_dt,2)+' ha':'')+(c.hg_tien?', số tiền '+bcTien(c.hg_tien):''));
    if(c.cd_tien||c.cd_so)x.push(bcSo(c.cd_so)+' cộng đồng'+(c.cd_dt?' với diện tích '+bcSo(c.cd_dt,2)+' ha':'')+(c.cd_tien?', số tiền '+bcTien(c.cd_tien):''));
    if(x.length)l.push('- '+(c.ct==='Chưa ghi chương trình'?'Chi trả tiền bảo vệ rừng':'Chi trả '+c.ct)+' cho '+x.join('; ')+'.');
  });
  if(!l.length)l.push('- Chỉ đạo Kiểm lâm địa bàn phối hợp, tham mưu UBND các xã triển khai kịp thời các chính sách chi trả dịch vụ môi trường rừng, giảm phát thải (ERPA) và các chương trình hỗ trợ bảo vệ rừng.');
  l.push('- Kết quả chi trả đúng, đầy đủ, công khai, minh bạch để người dân nhận, tự kiểm tra, giám sát.');
  T('ct',2,'9. Kết quả triển khai thực hiện các chương trình hỗ trợ bảo vệ rừng, chi trả dịch vụ môi trường rừng',l.join('\n'),true);
  T('ton',1,'III. MỘT SỐ TỒN TẠI VÀ NGUYÊN NHÂN CHỦ YẾU','');
  T('ton1',2,'1. Tồn tại',['- Tình hình khai thác gỗ trái phép, vận chuyển lâm sản và động vật hoang dã trái phép vẫn còn xảy ra nhỏ lẻ ở một số địa bàn.',
    '- Tình trạng lấn chiếm đất lâm nghiệp để trồng rừng, sản xuất nương rẫy vẫn còn xảy ra.',
    '- Vai trò, trách nhiệm của một số chính quyền cấp xã, các nhóm hộ bảo vệ rừng trong công tác tuần tra, bảo vệ rừng chưa thực sự phát huy hết hiệu quả.'].join('\n'));
  T('ton2',2,'2. Nguyên nhân chủ yếu',['* Về khách quan:','- Địa bàn rộng, giao thông và thông tin liên lạc khó khăn; nhiều khu vực tiếp giáp các xã, tỉnh khác, biên giới Việt - Lào.',
    '- Đời sống của người dân còn khó khăn, thiếu đất sản xuất; hiệu quả kinh tế từ bảo vệ rừng mang lại còn thấp.',
    '* Về chủ quan:','- Công tác tham mưu của một số Kiểm lâm địa bàn chưa thực sự chủ động; công tác phối hợp giữa các lực lượng có lúc chưa chặt chẽ.'].join('\n'));
  T('p2',0,'PHẦN 2\nPHƯƠNG HƯỚNG, NHIỆM VỤ TRỌNG TÂM '+sau.toLocaleUpperCase('vi'),'',true);
  T('db',1,'I. DỰ BÁO TÌNH HÌNH',['- Đời sống nhân dân trên địa bàn vẫn còn khó khăn, nhu cầu đất sản xuất, nhu cầu sử dụng lâm sản tại chỗ tiếp tục gia tăng, tạo áp lực lớn cho công tác quản lý, bảo vệ, phát triển rừng.',
    '- Nguy cơ khai thác lâm sản trái phép ở các khu rừng có trữ lượng, vùng biên giới, vùng giáp ranh; thời tiết diễn biến phức tạp, nguy cơ cháy rừng cao trong mùa khô.'].join('\n'));
  T('mt',1,'II. MỤC TIÊU VÀ YÊU CẦU','');
  T('mt1',2,'1. Mục tiêu','Bảo vệ tốt diện tích rừng hiện có, giữ vững an ninh rừng, không để xảy ra điểm nóng về khai thác, mua bán, vận chuyển lâm sản, chặt phá rừng trái phép trên địa bàn; hạn chế thấp nhất số vụ và thiệt hại do cháy rừng gây ra; phấn đấu hoàn thành 100% các chỉ tiêu kế hoạch quản lý, bảo vệ, phát triển rừng và PCCCR '+sau+'.');
  T('mt2',2,'2. Yêu cầu',['- Chủ động tham mưu cho chính quyền xây dựng phương án và tổ chức triển khai các biện pháp quản lý, bảo vệ, phát triển rừng và PCCCR hiệu quả.',
    '- Phát hiện sớm các điểm phá rừng, khai thác, mua bán, vận chuyển lâm sản trái phép để đấu tranh ngăn chặn kịp thời, không để hình thành điểm nóng.',
    '- Phối hợp tốt với chính quyền địa phương và các cơ quan liên quan trong tuyên truyền, phổ biến pháp luật, chống chặt phá rừng và thực hiện các chính sách bảo vệ, phát triển rừng.'].join('\n'));
  T('nvtt',1,'III. NHIỆM VỤ TRỌNG TÂM '+sau.toLocaleUpperCase('vi'),['1. Thực hiện tốt công tác tuyên truyền, giáo dục pháp luật về bảo vệ và phát triển rừng đến cán bộ, nhân dân và các chủ rừng.',
    '2. Chủ động tham mưu UBND các xã xây dựng, ban hành các chương trình, kế hoạch, phương án về bảo vệ và phát triển rừng, phòng cháy, chữa cháy rừng; đôn đốc triển khai thực hiện có hiệu quả.',
    '3. Phối hợp với các cơ quan, đơn vị, chủ rừng và UBND các xã triển khai công tác chống chặt phá, khai thác, mua bán, vận chuyển lâm sản và săn bắt động vật hoang dã trái phép.',
    '4. Thực hiện tốt công tác phòng cháy, chữa cháy rừng; kiểm tra việc thực hiện phương án PCCCR của các chủ rừng; tổ chức trực cháy trong các ngày nắng nóng cao điểm.',
    '5. Thực hiện tốt các chính sách chi trả dịch vụ môi trường rừng, giảm phát thải (ERPA), hỗ trợ bảo vệ rừng kịp thời, đầy đủ đến người dân.',
    '6. Cập nhật, theo dõi diễn biến rừng đầy đủ, chính xác; duy trì hoạt động của tổ theo dõi biến động rừng để kịp thời phát hiện, xử lý các trường hợp phá rừng, lấn chiếm đất rừng.',
    '7. Phát hiện, ngăn chặn và xử lý hoặc tham mưu cấp có thẩm quyền xử lý kịp thời các vụ vi phạm hành chính trong lĩnh vực lâm nghiệp theo đúng quy định pháp luật.'].join('\n'));
  T('gp',1,'IV. MỘT SỐ GIẢI PHÁP CHỦ YẾU',['1. Tranh thủ sự lãnh đạo, chỉ đạo của Chi cục Lâm nghiệp và Kiểm lâm, cấp ủy, chính quyền địa phương; tiếp tục thực hiện Đề án triển khai Chỉ thị số 13-CT/TW, Kết luận số 61-KL/TW của Ban Bí thư.',
    '2. Tăng cường phối hợp với các lực lượng Công an, Quân sự, Biên phòng và UBND các xã trong công tác bảo vệ rừng, phòng cháy, chữa cháy rừng.',
    '3. Xây dựng kế hoạch hoạt động hằng tháng, quý, năm của đơn vị để triển khai chỉ đạo kịp thời, sát đúng với tình hình địa phương.',
    '4. Đẩy mạnh chuyển đổi số, ứng dụng công nghệ thông tin trong quản lý, bảo vệ và phát triển rừng; tăng cường kiểm tra, giám sát việc thực thi nhiệm vụ của Kiểm lâm địa bàn.'].join('\n'));
  T('kn',1,'V. KIẾN NGHỊ, ĐỀ XUẤT','Không.');
  T('ket',-1,'',don+' báo cáo '+(nam?'tổng kết đánh giá kết quả thực hiện nhiệm vụ ':'kết quả thực hiện nhiệm vụ ')+ten+' và phương hướng, nhiệm vụ trọng tâm '+sau+' để '+(ch.capTren||'Chi cục Lâm nghiệp và Kiểm lâm Nghệ An')+' biết, chỉ đạo./.',true);
  return M;
}

/* ===================== MÀN SOẠN BÁO CÁO ===================== */
function bcthSua(){
  var cur=BCTH.cur,loai=cur.loai,bc=cur.bc,ch=bcCh(loai),msg=el('div',{});
  var oSo=el('input',{type:'text',placeholder:'VD: 85'});oSo.value=bc.so||'';
  var oNgay=el('input',{type:'date'});oNgay.value=bc.ngay||BCTH.cfg[loai].homNay;
  var oTy=el('textarea',{rows:2});oTy.value=bc.trichYeu||'';
  var oTa={},oTd={};
  function cao(t){t.style.height='auto';t.style.height=(t.scrollHeight+4)+'px'}
  var dau=el('div',{class:'card'},[el('p',{class:'hello',text:'Báo cáo '+bc.kyTen}),
    cur.daLuu?el('div',{class:'mut',text:'Bản đã lưu lúc '+cur.daLuu.replace(/(\d{4})-(\d\d)-(\d\d)/,'$3/$2/$1')}):el('div',{class:'mut',text:'Bản nháp mới – chưa lưu.'}),
    el('div',{class:'lsr'},[el('label',{style:'flex:1'},[el('span',{class:'lsl',text:'Số văn bản'}),oSo]),el('label',{style:'flex:1.4'},[el('span',{class:'lsl',text:'Ngày ban hành'}),oNgay])]),
    el('div',{class:'hint',text:loai==='NQ'?'Số ghi: Số '+(bc.so?bcSoKy(bc.so):'…')+'-BC/'+ch.kyHieu+' (số nhỏ hơn 10 tự thêm 0)':'Số ghi: Số: '+(bc.so?bcSoKy(bc.so):'…')+'/BC-'+ch.kyHieu}),
    el('label',{},[el('span',{text:'Trích yếu (dưới chữ BÁO CÁO)'}),oTy])]);
  var the=[dau];
  bc.muc.forEach(function(m){
    var ta=el('textarea',{rows:3,class:'bcnd'});ta.value=m.nd||'';ta.oninput=function(){cao(ta)};oTa[m.id]=ta;
    var td=null;
    if(m.cap>=0){td=m.cap===0?el('textarea',{rows:2,class:'bctd bctd1'}):el('input',{type:'text',class:'bctd'+(m.cap<=1?' bctd1':'')});td.value=m.td;oTd[m.id]=td}   // PHẦN: 2 dòng
    var khongNd=!String(m.nd||'').trim()&&m.cap<=1&&m.tu;
    the.push(el('div',{class:'card bcmuc'+(m.cap===0?' bcphan':'')},[
      m.tu?el('div',{class:'bctu',text:'⚙ Tự tổng hợp từ số liệu – sửa được'}):null,
      td,m.cap===0?null:(khongNd&&m.cap>=0?null:ta)]));
    setTimeout(function(){cao(ta)},0);
  });
  function gom(){
    var o=JSON.parse(JSON.stringify(bc));
    o.so=String(oSo.value||'').trim();o.ngay=oNgay.value;o.trichYeu=String(oTy.value||'').trim();
    o.muc.forEach(function(m){if(oTa[m.id])m.nd=oTa[m.id].value.replace(/\s+$/,'');if(oTd[m.id])m.td=oTd[m.id].value.trim()});
    return o;
  }
  var nLuu=el('button',{class:'p',style:'width:100%',text:'💾 Lưu báo cáo'});
  var nWord=el('button',{class:'p',style:'width:100%;margin-top:8px',text:'📄 Tạo file Word'});
  var nLai=el('button',{class:'s',style:'width:100%;margin-top:8px',text:'↻ Lấy lại số liệu cho các mục tự tổng hợp'});
  var nXoa=cur.daLuu?el('button',{class:'d',style:'width:100%;margin-top:8px',text:'🗑 Xóa bản đã lưu'}):null;
  nLuu.onclick=function(){
    var o=gom();nLuu.disabled=true;msg.innerHTML='';
    call(loai+'_LUU',{ky:cur.ky,data:o}).then(function(x){nLuu.disabled=false;
      if(!x||!x.ok){msg.appendChild(el('div',{class:'err',text:(x&&x.message)||'Lỗi'}));return}
      cur.bc=o;cur.daLuu=new Date().toISOString().slice(0,16).replace('T',' ');thongBao(x.message);bcthSua();
    }).catch(function(e){nLuu.disabled=false;msg.appendChild(el('div',{class:'err',text:'Chưa lưu được ('+errMsg(e)+'). Nội dung vẫn còn trên màn hình; bạn vẫn có thể tạo file Word.'}))});
  };
  nWord.onclick=function(){bcthWord(loai,gom())};
  nLai.onclick=function(){
    if(!confirm('Viết lại các mục có dấu ⚙ từ số liệu mới nhất? Những chỗ bạn đã sửa trong các mục này sẽ mất.'))return;
    cur.bc=gom();nLai.disabled=true;
    call(loai+'_SOLIEU',{ky:cur.ky}).then(function(s){nLai.disabled=false;
      if(!s||!s.ok){alert((s&&s.message)||'Lỗi');return}
      var moi=loai==='NQ'?nqMuc(cur.ky,s,ch):bcqMuc(cur.ky,s,ch);
      cur.bc.muc=cur.bc.muc.map(function(m){if(!m.tu)return m;var x=moi.filter(function(y){return y.id===m.id})[0];return x||m});
      thongBao('Đã lấy lại số liệu.');bcthSua();
    }).catch(function(e){nLai.disabled=false;alert(errMsg(e))});
  };
  if(nXoa)nXoa.onclick=function(){
    if(!confirm('Xóa bản đã lưu của báo cáo '+bc.kyTen+'?'))return;
    call(loai+'_XOA',{ky:cur.ky}).then(function(x){if(x&&x.ok){thongBao(x.message);bcthHome(loai)}else alert((x&&x.message)||'Lỗi')}).catch(function(e){alert(errMsg(e))});
  };
  the.push(el('div',{class:'card'},[nLuu,nWord,nLai,nXoa,msg,
    el('div',{class:'hint',text:'File Word tạo ngay trên máy theo đúng thể thức '+(loai==='NQ'?'văn bản của Đảng (Hướng dẫn 05-HD/VPTW)':'văn bản hành chính (Nghị định 30/2020/NĐ-CP)')+'. Thông tin người ký, nơi nhận sửa ở "Thông tin chung".'})]));
  show(the,function(){bcthDs(loai)});
}

/* ---------- xuất Word ---------- */
function bcthNoiDung(bc){   // các mục → các dòng nội dung (đề mục in đậm "**", PHẦN in đậm canh giữa "##")
  var L=[];
  bc.muc.forEach(function(m){
    if(m.cap===0){String(m.td||'').split('\n').forEach(function(x){if(x.trim())L.push('##'+x.trim())});}
    else if(m.cap>0&&String(m.td||'').trim())L.push('**'+m.td.trim());
    String(m.nd||'').split('\n').forEach(function(x){if(x.trim())L.push(x.replace(/\s+$/,''))});
  });
  return L.join('\n');
}
function bcthDuLieuWord(loai,bc){
  var ch=bcCh(loai),n=bcNgayVB(bc.ngay||BCTH.cfg[loai].homNay),hoa=function(s){return String(s||'').toLocaleUpperCase('vi')};
  var d={so:bc.so?bcSoKy(bc.so):'      ',kyHieu:ch.kyHieu,diaDanh:ch.diaDanh,dd:n.dd,mm:n.mm,yyyy:n.yyyy,trichYeu:bc.trichYeu||'',
    noiDung:bcthNoiDung(bc),noiNhan:ch.noiNhan,quyenKy:hoa(ch.quyenKy),chucVu:hoa(ch.chucVu),nguoiKy:ch.nguoiKy||''};
  if(loai==='NQ'){d.capTren=hoa(ch.capTren);d.chiBo=hoa(ch.chiBo)}else{d.coQuanCT=hoa(ch.coQuanCT);d.donVi=hoa(ch.donVi)}
  return d;
}
function bcthWord(loai,bc){
  var d=bcthDuLieuWord(loai,bc);
  if(!d.nguoiKy&&!confirm('Chưa có họ tên người ký (sửa ở "Thông tin chung"). Vẫn tạo file Word?'))return;
  thongBao('Đang tạo file Word…',1500);
  DOCX.tao(loai==='NQ'?'bc_nq_cb.docx':'bc_chuyen_mon.docx',d).then(function(blob){
    var ten=loai==='NQ'?'BC thuc hien NQ chi bo thang '+bc.ky.slice(5,7)+'.'+bc.ky.slice(0,4)+'.docx'
      :'BC chuyen mon '+(bc.ky.slice(5)==='N'?'nam '+bc.ky.slice(0,4):bc.ky.slice(5).replace('Q','quy ')+' nam '+bc.ky.slice(0,4))+'.docx';
    chiaSeFile(blob,ten,'📄');
  }).catch(function(e){alert('Không tạo được file Word: '+errMsg(e))});
}

/* ===================== BÁO CÁO THÁNG CỦA KIỂM LÂM ĐỊA BÀN (12/12/2026) =====================
   Mở từ Nhật ký > Danh sách (nút "📋 Báo cáo tháng") – dùng chung cho mọi người (người thường: của mình; người xem tất cả: người đang lọc).
   Theo mẫu "1. Mau bao cao thang KLDB.docx" (mau/bc_thang_kldb.docx). Máy chủ NK_BCT trả nhật ký, số liệu tháng của xã, nhiệm vụ, điểm biến động;
   ở đây viết các mục, người dùng sửa rồi tạo file Word. Bản đang sửa giữ trên máy (localStorage) theo người + tháng. */
var BCT={};
function bctKhoa(ten,thang){return 'qlct_bct:'+((phien()||{}).email||'')+':'+ten+':'+thang}
function bctNg(s){var p=String(s||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(s||'')}
function bctThang(t){var p=t.split('-');return Number(p[1])+'/'+p[0]}
function bctXa(r){return r.xa.length?r.xa.join(', '):'…'}
/* 30/12/2026: xa → báo cáo THEO ĐỊA BÀN (gộp mọi cán bộ phụ trách xã đó); không có xa → báo cáo cá nhân */
function bctKhoaR(r){return r.theoXa?'DB:'+r.theoXa:r.ten}
function bctTenHien(r){return r.theoXa?'Địa bàn xã '+r.theoXa+' ('+(r.thanhVien||[]).join(', ')+')':r.ten}
function nkBaoCaoThang(thang,ten,xa){
  show([msgCard('Đang tổng hợp nhật ký tháng '+bctThang(thang)+(xa?' – địa bàn xã '+xa:'')+'…')],boot);
  call('NK_BCT',xa?{thang:thang,nguoi:ten,xa:xa}:{thang:thang,nguoi:ten}).then(function(r){
    if(!r||!r.ok){show([msgCard((r&&r.message)||'Lỗi',true,[retry(function(){nkBaoCaoThang(thang,ten,xa)})])],boot);return}
    BCT.r=r;
    var luu=null;try{luu=JSON.parse(localStorage.getItem(bctKhoa(bctKhoaR(r),r.thang))||'null')}catch(e){luu=null}
    BCT.bc=luu&&luu.muc?luu:bctTao(r);BCT.coNhap=!!(luu&&luu.muc);
    bctSua();
  }).catch(function(e){show([msgCard('Lỗi: '+errMsg(e),true,[retry(function(){nkBaoCaoThang(thang,ten,xa)})])],boot)});
}
/* các mục báo cáo từ dữ liệu */
function bctTao(r){
  var xa=bctXa(r),T=bctThang(r.thang),T2=bctThang(r.thangSau),dung={};
  var nk=r.nk.map(function(e,i){e.i=i;return e});
  var n=function(x){return Number(x)||0};
  var co=function(e,re,keys){return (keys||[]).some(function(k){return n(e.f[k])})||re.test(e.hd)};
  var lay=function(re,keys){return nk.filter(function(e){if(dung[e.i])return false;var ok=co(e,re,keys);if(ok)dung[e.i]=1;return ok})};
  var noi=function(e){var x=[e.nd,e.dd].filter(Boolean).join(', tại ');return x};
  var cung=function(e){
    if(r.theoXa){var a=[e.nhap].concat(e.cung||[],e.khac||[]).filter(Boolean);return a.length?' ('+a.join(', ')+')':''}   /* địa bàn: ghi rõ ai làm */
    var d=[e.nhap].concat(e.cung||[]).filter(function(t){return t!==r.ten});return d.length?' (cùng '+d.join(', ')+(e.khac&&e.khac.length?', '+e.khac.join(', '):'')+')':''};
  var ai=function(e){return r.theoXa?cung(e):''};   /* báo cáo địa bàn: mọi dòng ghi rõ người thực hiện */
  var sltCua=function(k){var s=0;r.slt.forEach(function(x){s+=n(x.f[k])});return s};
  var M=[],T_=function(id,td,nd){M.push({id:id,td:td,nd:nd})};
  // 1. tuyên truyền, PCCCR
  var pl=lay(/tuyên truyền/i,['pl_dot']),l=[];
  pl.forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+(noi(e)||e.hd)+(n(e.f.pl_ng)?'; '+n(e.f.pl_ng)+' người tham gia':'')+cung(e)+'.')});
  if(pl.length){var sb=0,sn=0;pl.forEach(function(e){sb+=n(e.f.pl_dot)||1;sn+=n(e.f.pl_ng)});l.push('Tổng cộng: '+bcSo2(sb)+' buổi'+(sn?', '+bcSo(sn)+' người tham gia':'')+'.')}
  else l.push('Trong tháng chưa tổ chức tuyên truyền pháp luật.');
  T_('pl','1.1. Công tác tuyên truyền pháp luật: (số buổi, địa điểm, số người tham gia, nội dung tuyên truyền):',l.join('\n'));
  var pc=lay(/cháy|pccc|diễn tập/i,['pc_dot']);l=[];
  pc.forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+e.hd+(e.nd?': '+e.nd:'')+(e.dd?', tại '+e.dd:'')+ai(e)+'.')});
  if(sltCua('ccr'))l.push('- Tham gia chữa cháy rừng: '+bcSo(sltCua('ccr'))+' ngày'+(sltCua('ccr_ng')?', '+bcSo(sltCua('ccr_ng'))+' lượt người':'')+'.');
  if(sltCua('dtpc'))l.push('- Diễn tập PCCCR: '+bcSo(sltCua('dtpc'))+' đợt'+(sltCua('dtpc_ng')?', '+bcSo(sltCua('dtpc_ng'))+' người tham gia':'')+'.');
  if(!l.length)l.push('- Thường xuyên theo dõi cấp dự báo cháy rừng, đôn đốc chủ rừng, UBND xã thực hiện phương án PCCCR. Trong tháng trên địa bàn không xảy ra cháy rừng.');
  T_('pc','1.2. Công tác PCCCR:',l.join('\n'));
  // 2. tuần tra, vi phạm
  var vp=lay(/vi phạm/i,['vp_vu']);
  var tt=lay(/tuần tra/i,['tt_dot']);l=[];
  tt.forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': tuần tra'+(e.f.tk?' tiểu khu '+e.f.tk:'')+(e.dd?', '+e.dd:'')+(n(e.f.tt_ng)?'; '+n(e.f.tt_ng)+' người':'')+(e.nd?'; '+e.nd:'')+cung(e)+'.')});
  if(tt.length){var sd=0,sg=0;tt.forEach(function(e){sd+=n(e.f.tt_dot)||1;sg+=n(e.f.tt_ng)});l.push('Tổng cộng: '+bcSo2(sd)+' đợt tuần tra'+(sg?', '+bcSo(sg)+' lượt người':'')+'.')}
  else l.push('Trong tháng chưa ghi nhật ký tuần tra rừng.');
  T_('tt','2.1. Công tác tuần tra rừng:',l.join('\n'));
  l=[];
  vp.forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+(e.f.vp_hv||e.nd||e.hd)+(e.dd?' tại '+e.dd:'')+(n(e.f.vp_vu)?': '+bcSo2(n(e.f.vp_vu))+' vụ':'')+(n(e.f.vp_m3)?', '+bcSo(n(e.f.vp_m3),3)+' m3 gỗ':'')+(n(e.f.vp_m2)?', '+bcSo(n(e.f.vp_m2),0)+' m2':'')+(n(e.f.vp_tien)?', phạt '+bcTien(n(e.f.vp_tien)):'')+ai(e)+'.')});
  if(!l.length)l.push('Trong tháng chưa phát hiện vụ vi phạm.');
  T_('vp','2.2. Phát hiện và tham mưu xử lý vi phạm:',l.join('\n'));
  // 3. DBR, phát triển rừng, chương trình, chuyển mục đích
  var db=lay(/diễn biến|biến động/i,['db_lo','db_dt']);l=[];
  db.forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+e.hd+(e.nd?': '+e.nd:'')+(n(e.f.db_lo)?'; '+n(e.f.db_lo)+' lô':'')+(n(e.f.db_dt)?', '+bcSo(n(e.f.db_dt),4)+' ha':'')+ai(e)+'.')});
  r.bdr.forEach(function(d){l.push('- Kiểm tra điểm biến động '+d.so+([d.tk?'TK '+d.tk:'',d.kh?'khoảnh '+d.kh:'',d.lo?'lô '+d.lo:''].filter(Boolean).length?' ('+[d.tk?'TK '+d.tk:'',d.kh?'khoảnh '+d.kh:'',d.lo?'lô '+d.lo:''].filter(Boolean).join(', ')+')':'')+' ngày '+bctNg(d.ngay)+': '+d.hienTrang+(d.nguyenNhan?' – '+d.nguyenNhan:'')+(n(d.dtMat)?', '+bcSo(n(d.dtMat),4)+' ha':'')+'.')});
  if(sltCua('dbr_lo')||sltCua('dbr'))l.push('Tổng hợp tháng: cập nhật '+bcSo(sltCua('dbr_lo'))+' lô, diện tích '+bcSo(sltCua('dbr'),4)+' ha.');
  if(!l.length)l.push('Trong tháng không phát hiện diễn biến rừng.');
  T_('db','3.1. Công tác theo dõi DBR.',l.join('\n'));
  l=[];
  if(sltCua('tr_rung')||sltCua('tr_ph'))l.push('- Trồng rừng tập trung: '+bcSo(sltCua('tr_rung')+sltCua('tr_ph'),2)+' ha'+(sltCua('tr_ph')?' (rừng sản xuất '+bcSo(sltCua('tr_rung'),2)+' ha, phòng hộ, đặc dụng '+bcSo(sltCua('tr_ph'),2)+' ha)':'')+'.');
  if(sltCua('tr_cay'))l.push('- Trồng cây phân tán: '+bcSo(sltCua('tr_cay'),0)+' cây.');
  if(sltCua('kt_rt')||sltCua('kt_cay'))l.push('- Khai thác gỗ rừng trồng: '+bcSo(sltCua('kt_rt')+sltCua('kt_cay'),2)+' m3.');
  if(sltCua('kt_ls'))l.push('- Khai thác lâm sản ngoài gỗ: '+bcSo(sltCua('kt_ls'),2)+'.');
  if(sltCua('cg_sl'))l.push('- Sản xuất cây giống: '+bcSo(sltCua('cg_sl'),0)+' cây.');
  lay(/khoanh nuôi|trồng rừng|khai thác/i,['kn_dt']).forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+e.hd+(e.nd?': '+e.nd:'')+(n(e.f.kn_dt)?'; '+bcSo(n(e.f.kn_dt),2)+' ha':'')+ai(e)+'.')});
  if(!l.length)l.push('Không phát sinh.');
  T_('pt','3.2. Sử dụng, phát triển rừng:',l.join('\n'));
  l=[];
  r.slt.forEach(function(x){['hg_ct','cd_ct'].forEach(function(k){var v=String(x.f[k]||'').trim();if(v)v.split('\n').forEach(function(d){if(d.trim())l.push('- '+(x.dt||'UBND xã '+x.xa)+' – chi trả '+(k==='hg_ct'?'hộ gia đình':'cộng đồng')+': '+d.trim()+'.')})})});
  lay(/chi trả|dvmtr|erpa|1719|hỗ trợ/i).forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+e.hd+(e.nd?': '+e.nd:'')+ai(e)+'.')});
  if(!l.length)l.push('Không phát sinh.');
  T_('ct','3.3. Kết quả thực hiện các chương trình bảo vệ rừng (DVMTR, 1719, Chương trình PTLNBV, ERPA):',l.join('\n'));
  l=[];
  lay(/chuyển mục đích/i,['cm_dt']).forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+(e.nd||e.hd)+(n(e.f.cm_dt)?'; '+bcSo(n(e.f.cm_dt),4)+' ha':'')+ai(e)+'.')});
  if(!l.length)l.push('Không phát sinh.');
  T_('cm','3.4. Chuyển mục đích sử dụng rừng:',l.join('\n'));
  // 4. nhiệm vụ khác
  l=[];
  nk.filter(function(e){return !dung[e.i]}).forEach(function(e){l.push('- Ngày '+bctNg(e.ngay)+': '+e.hd+(e.nd?': '+e.nd:'')+(e.f.vb_so?' (văn bản số '+e.f.vb_so+')':'')+ai(e)+'.')});
  r.nvXong.forEach(function(x){l.push('- Hoàn thành nhiệm vụ: '+x.ten+' (ngày '+bctNg(x.ngayxong)+').')});
  if(!l.length)l.push('Không có.');
  T_('khac','4. Kết quả thực hiện các nhiệm vụ khác (Bao gồm các nhiệm vụ đột xuất, nhiệm vụ không thường xuyên, kiểm tra các điểm biến động, nhiệm vụ được giao theo kế hoạch tháng tại mục 5 của Kiểm lâm địa bàn...).',l.join('\n'));
  // 5. bảng các lực lượng (số liệu tháng của xã)
  var dv=[];
  r.slt.forEach(function(x){
    var td=n(x.f.tt_dot),tn=n(x.f.tt_ng),pd=n(x.f.pl_dot),pn=n(x.f.pl_ng);
    if(!x.dt||td||tn||pd||pn)dv.push({ten:x.dt||'UBND xã '+x.xa,ttDot:td?String(td):'',ttNg:tn?String(tn):'',dd:'',kq:'',plDot:pd?String(pd):'',plNg:pn?String(pn):''});
  });
  if(!dv.some(function(x){return /^UBND xã/.test(x.ten)}))r.xa.forEach(function(x){dv.push({ten:'UBND xã '+x,ttDot:'',ttNg:'',dd:'',kq:'',plDot:'',plNg:''})});
  dv.push({ten:'Các nhóm nhận khoán BVR, BQL thôn bản',ttDot:'',ttNg:'',dd:'',kq:'',plDot:'',plNg:''});
  var coSl=dv.some(function(x){return x.ttDot||x.plDot});
  T_('dg','5.2. Đánh giá kết quả hoạt động của các lực lượng bảo vệ rừng.',coSl?'Các lực lượng bảo vệ rừng trên địa bàn đã tổ chức tuần tra, kiểm tra rừng, tuyên truyền pháp luật theo kế hoạch; phối hợp với Kiểm lâm địa bàn trong công tác quản lý, bảo vệ rừng.':'');
  // II, III, IV
  l=r.nvChua.map(function(x){return '- '+x.ten+' (hạn '+bctNg(x.han)+'): nguyên nhân …'});
  T_('chua','II. NHỮNG NHIỆM VỤ CHƯA THỰC HIỆN, NGUYÊN NHÂN.',l.length?l.join('\n'):'Không.');
  l=[];
  r.nvSau.forEach(function(x){
    if(x.kh)l.push('- Tuần tra rừng theo kế hoạch: '+(x.kh.tk&&x.kh.tk.length?'tiểu khu '+x.kh.tk.join(', '):'')+(x.kh.tg?', thời gian '+x.kh.tg:'')+'.');
    else l.push('- '+x.ten+' (hạn '+bctNg(x.han)+').');
  });
  if(!r.nvSau.some(function(x){return x.kh}))l.push('- Tuần tra, kiểm tra rừng: tối thiểu 02 đợt.');
  l.push('- Tuyên truyền pháp luật về lâm nghiệp: tối thiểu 01 đợt.');
  l.push('- Theo dõi diễn biến rừng, phối hợp UBND xã, chủ rừng thực hiện các nhiệm vụ quản lý, bảo vệ rừng trên địa bàn.');
  T_('kh','III. KẾ HOẠCH THÁNG '+T2,l.join('\n'));
  T_('kn','IV. KIẾN NGHỊ, ĐỀ XUẤT.','Không.');
  return {thang:r.thang,ngay:r.homNay,xa:xa,muc:M,dv:dv,
    mo:'Thực hiện kế hoạch số ……/KH-HKL, ngày …/…/'+r.thang.slice(0,4)+' của Hạt Kiểm lâm, kế hoạch thực hiện nhiệm vụ tháng '+T+'. Kiểm lâm địa bàn xã '+xa+' báo cáo kết quả hoạt động tháng '+T+' và xây dựng kế hoạch tháng '+T2+' như sau:',
    ket:'Trên đây là báo cáo đánh giá kết quả thực hiện nhiệm vụ tháng '+T+', kế hoạch tháng '+T2+' của Kiểm lâm địa bàn xã '+xa+'./.'};
}
function bctSua(){
  var r=BCT.r,bc=BCT.bc,oTa={},msg=el('div',{});
  function cao(t){t.style.height='auto';t.style.height=(t.scrollHeight+4)+'px'}
  function ta(v,fn){var t=el('textarea',{rows:2,class:'bcnd'});t.value=v||'';t.oninput=function(){cao(t);fn(t.value);nho()};setTimeout(function(){cao(t)},0);return t}
  function nho(){try{localStorage.setItem(bctKhoa(bctKhoaR(r),r.thang),JSON.stringify(bc))}catch(e){}}
  var oNgay=el('input',{type:'date'});oNgay.value=bc.ngay;oNgay.onchange=function(){bc.ngay=oNgay.value;nho()};
  var oXa=el('input',{type:'text'});oXa.value=bc.xa;oXa.oninput=function(){bc.xa=oXa.value;nho()};
  var the=[el('div',{class:'card'},[el('p',{class:'hello',text:'Báo cáo tháng '+bctThang(r.thang)+' – '+bctTenHien(r)}),
    el('div',{class:'mut',text:BCT.coNhap?'Đang mở bản sửa dở trên máy. Bấm "↻ Tạo lại từ nhật ký" để lấy số liệu mới.':'Tự tổng hợp từ nhật ký có tên bạn (kể cả đi cùng), số liệu tháng của xã, nhiệm vụ. Sửa trực tiếp rồi bấm "Tạo file Word".'}),
    el('div',{class:'lsr'},[el('label',{style:'flex:1.4'},[el('span',{class:'lsl',text:'Xã (KLĐB xã …)'}),oXa]),el('label',{style:'flex:1'},[el('span',{class:'lsl',text:'Ngày báo cáo'}),oNgay])]),
    el('label',{},[el('span',{text:'Mở đầu'}),ta(bc.mo,function(v){bc.mo=v})])])];
  var vao=function(id){return bc.muc.filter(function(m){return m.id===id})[0]};
  function the1(td,ids){var c=el('div',{class:'card bcmuc'},[el('div',{class:'bctd bctd1',text:td})]);ids.forEach(function(id){var m=vao(id);c.appendChild(el('div',{class:'bctd',text:m.td}));c.appendChild(ta(m.nd,function(v){m.nd=v}))});return c}
  the.push(the1('I. KẾT QUẢ THỰC HIỆN NHIỆM VỤ TRONG THÁNG. – 1. Tuyên truyền, PCCCR',['pl','pc']));
  the.push(the1('2. Tuần tra, chống chặt phá rừng, kiểm tra, kiểm soát lâm sản',['tt','vp']));
  the.push(the1('3. Theo dõi DBR, sử dụng, phát triển rừng, chính sách, chuyển mục đích',['db','pt','ct','cm']));
  the.push(the1('',['khac']));
  // bảng 5.1
  var bang=el('div',{});
  function veBang(){
    bang.innerHTML='';
    bc.dv.forEach(function(x,i){
      var o=function(k,ph,w){var t=el('input',{type:'text',placeholder:ph,style:'flex:'+(w||1)+';min-width:0'});t.value=x[k]||'';t.oninput=function(){x[k]=t.value;nho()};return el('label',{style:'flex:'+(w||1)+';min-width:0'},[el('span',{class:'lsl',text:ph}),t])};
      bang.appendChild(el('div',{class:'item'},[
        el('div',{class:'lsr'},[o('ten','Đơn vị',3),el('button',{class:'s',text:'✕',title:'Bỏ dòng',onclick:function(){bc.dv.splice(i,1);nho();veBang()}})]),
        el('div',{class:'lsr'},[o('ttDot','Tuần tra: số đợt'),o('ttNg','Số người'),o('plDot','TTPL: số đợt'),o('plNg','Số người')]),
        el('div',{class:'lsr'},[o('dd','Địa điểm (TK, khoảnh)',1.3),o('kq','Kết quả, xử lý',1.3)])]));
    });
    bang.appendChild(el('button',{class:'s',text:'+ Thêm đơn vị',onclick:function(){bc.dv.push({ten:'',ttDot:'',ttNg:'',dd:'',kq:'',plDot:'',plNg:''});nho();veBang()}}));
  }
  veBang();
  the.push(el('div',{class:'card bcmuc'},[el('div',{class:'bctd bctd1',text:'5. Theo dõi chủ rừng theo Đề án triển khai thực hiện Chỉ thị 13-CT/TW.'}),el('div',{class:'bctd',text:'5.1. Kết quả thực hiện nhiệm vụ (bảng):'}),
    el('div',{class:'hint',text:'Số đợt, số người lấy từ Số liệu tháng của xã (UBND xã, chủ rừng). Thêm/sửa trực tiếp.'}),bang]));
  the.push(the1('',['dg']));
  ['chua','kh','kn'].forEach(function(id){var m=vao(id);the.push(el('div',{class:'card bcmuc'},[el('div',{class:'bctd bctd1',text:m.td}),ta(m.nd,function(v){m.nd=v})]))});
  the.push(el('div',{class:'card'},[el('label',{},[el('span',{text:'Câu kết'}),ta(bc.ket,function(v){bc.ket=v})])]));
  var nW=el('button',{class:'p',style:'width:100%',text:'📄 Tạo file Word',onclick:function(){bctWord()}});
  var nL=el('button',{class:'s',style:'width:100%;margin-top:8px',text:'↻ Tạo lại từ nhật ký (bỏ các chỗ đã sửa)',onclick:function(){
    if(!confirm('Tạo lại báo cáo từ nhật ký, số liệu mới nhất? Các chỗ đã sửa sẽ mất.'))return;
    try{localStorage.removeItem(bctKhoa(bctKhoaR(r),r.thang))}catch(e){}nkBaoCaoThang(r.thang,r.ten,r.theoXa||'')}});
  the.push(el('div',{class:'card'},[nW,nL,msg,el('div',{class:'hint',text:'Bản đang sửa tự giữ trên máy này. File Word theo mẫu báo cáo tháng của Kiểm lâm địa bàn (thể thức Nghị định 30/2020/NĐ-CP).'})]));
  show(the,function(){nkHome('ds')});
}
function bctWord(){
  var r=BCT.r,bc=BCT.bc,d=bctDuLieu(r,bc);
  thongBao('Đang tạo file Word…',1500);
  DOCX.tao('bc_thang_kldb.docx',d).then(function(blob){
    chiaSeFile(blob,bctTenFile(r,bc),'📄');
  }).catch(function(e){alert('Không tạo được file Word: '+errMsg(e))});
}
function bctTenFile(r,bc){return 'Bao cao thang '+r.thang.slice(5)+'.'+r.thang.slice(0,4)+' KLDB '+String(bc.xa).replace(/[^\wÀ-ỹ ]/g,'')+'.docx'}
/* dữ liệu điền mẫu Word (tách khỏi bctWord 30/12/2026 để xuất toàn hạt) */
function bctDuLieu(r,bc){
  var n=bcNgayVB(bc.ngay||r.homNay),T=bctThang(r.thang),T2=bctThang(r.thangSau);
  var vao=function(id){return bc.muc.filter(function(m){return m.id===id})[0]};
  var L=[bc.mo,'**I. KẾT QUẢ THỰC HIỆN NHIỆM VỤ TRONG THÁNG.','**1. Công tác tuyên truyền pháp luật, phòng cháy và chữa cháy rừng.'];
  var them=function(id){var m=vao(id);L.push('**'+m.td);String(m.nd||'').split('\n').forEach(function(x){if(x.trim())L.push(x.replace(/\s+$/,''))})};
  them('pl');them('pc');
  L.push('**2. Công tác tuần tra, chống chặt phá rừng, kiểm tra, kiểm soát lâm sản.');them('tt');them('vp');
  L.push('**3. Công tác theo dõi DBR, sử dụng, phát triển rừng và thực hiện các chính sách bảo vệ rừng, Chuyển mục đích sử dụng rừng.');them('db');them('pt');them('ct');them('cm');
  them('khac');
  L.push('**5. Theo dõi chủ rừng theo Đề án triển khai thực hiện Chỉ thị 13-CT/TW.');L.push('**5.1. Kết quả thực hiện nhiệm vụ:');
  var L2=[];var them2=function(id){var m=vao(id);L2.push('**'+m.td);String(m.nd||'').split('\n').forEach(function(x){if(x.trim())L2.push(x.replace(/\s+$/,''))})};
  them2('dg');them2('chua');them2('kh');them2('kn');L2.push(bc.ket);
  var hoa=function(s){return String(s||'').toLocaleUpperCase('vi')};
  var d={donVi:hoa(bbDonVi()),XA:hoa(bc.xa),diaDanh:'Tương Dương',dd:n.dd,mm:n.mm,yyyy:n.yyyy,
    trichYeu:'Đánh giá kết quả hoạt động tháng '+T+'\nKế hoạch thực hiện nhiệm vụ tháng '+T2,
    noiDung:L.join('\n'),noiDung2:L2.join('\n'),nguoiKy:r.ten,
    dv:bc.dv.filter(function(x){return String(x.ten||'').trim()}).map(function(x,i){return Object.assign({},x,{stt:String(i+1)})})};
  return d;
}
/* 30/12/2026: BÁO CÁO THÁNG TOÀN HẠT – quản trị / giao việc: tạo báo cáo tháng của từng kiểm lâm địa bàn (bản đã sửa trên máy nếu có,
   không thì bản tự tổng hợp), gói thành một file .zip (mỗi người một file Word). ds = họ tên; nut/msg: nút bấm và chỗ báo tiến độ. */
window.bctToanHat=function(thang,ds,nut,msg,theoXa){   /* theoXa: ds là danh sách xã – mỗi địa bàn một file (30/12/2026) */
  if(!ds.length){alert('Không có kiểm lâm địa bàn nào (cột Địa bàn trong danh sách cán bộ).');return}
  var files=[],loi=[],i=0,dung={};
  nut.disabled=true;
  var bao=function(t){msg.innerHTML='';msg.appendChild(el('div',{class:'mut',text:t}))};
  var buoc=function(){
    if(i>=ds.length)return Promise.resolve();
    var ten=ds[i++];bao('Đang làm báo cáo tháng '+bctThang(thang)+' – '+i+'/'+ds.length+': '+(theoXa?'xã ':'')+ten+'…');
    return call('NK_BCT',theoXa?{thang:thang,xa:ten}:{thang:thang,nguoi:ten}).then(function(r){
      if(!r||!r.ok){loi.push(ten+': '+((r&&r.message)||'lỗi'));return}
      var luu=null;try{luu=JSON.parse(localStorage.getItem(bctKhoa(bctKhoaR(r),r.thang))||'null')}catch(e){}
      var bc=luu&&luu.muc?luu:bctTao(r);
      return DOCX.tao('bc_thang_kldb.docx',bctDuLieu(r,bc)).then(function(b){return b.arrayBuffer()}).then(function(ab){
        var f=bctTenFile(r,bc).replace(/\.docx$/,'')+(r.theoXa?'':' - '+r.ten),k=f,n=2;while(dung[k])k=f+' ('+(n++)+')';dung[k]=1;
        files.push({n:k+'.docx',d:new Uint8Array(ab)});
      });
    }).catch(function(e){loi.push(ten+': '+errMsg(e))}).then(buoc);
  };
  buoc().then(function(){
    nut.disabled=false;msg.innerHTML='';
    if(!files.length){msg.appendChild(el('div',{class:'err',text:'Không tạo được báo cáo nào. '+loi.join('; ')}));return}
    msg.appendChild(el('div',{class:'ok',text:'Báo cáo tháng '+bctThang(thang)+': '+files.length+(theoXa?' địa bàn':' kiểm lâm địa bàn')+(loi.length?' (lỗi: '+loi.join('; ')+')':'')+'.'}));
    var p=thang.split('-');
    chiaSeFile(XL.zip(files,'application/zip'),'BaoCaoThang_KLDB_'+(theoXa?'TheoDiaBan':'ToanHat')+'_T'+p[1]+'_'+p[0]+'.zip','📄');
  });
};

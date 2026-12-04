-- สร้างอัตโนมัติจาก db/scripts/gen_master.py
-- ต้นทาง: ใบสั่งจอง ปี69.xlsx
-- ใบสั่งจอง: 1 ใบ ต่อ 1 แผนกวิชา (26 ใบ)  สินค้า: 24 รายการ
SET search_path = srtc, public;

-- ปีการศึกษา
INSERT INTO academic_year (year_be,label,order_open_at,order_close_at,hold_minutes,pickup_date,is_active)
VALUES (2570,'ปีการศึกษา 2570', now(), now() + interval '60 days', 2880, DATE '2028-05-10', true);

-- ระดับการศึกษา
INSERT INTO education_level (code,name_th,code_digit,sort_order) VALUES ('PWC','ประกาศนียบัตรวิชาชีพ (ปวช.)','2',1);
INSERT INTO education_level (code,name_th,code_digit,sort_order) VALUES ('PWS','ประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.)','3',2);
INSERT INTO education_level (code,name_th,code_digit,sort_order) VALUES ('BTECH','เทคโนโลยีบัณฑิต (ทล.บ.)','7',3);

-- แผนกวิชา
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20101','ช่างยนต์','ชย.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20102','ช่างกลโรงงาน','ชก.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20103','ช่างเชื่อมโลหะ','ชช.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20104','ช่างไฟฟ้ากำลัง','ชฟ.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20105','ช่างอิเล็กทรอนิกส์','ชอ.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20106','ช่างก่อสร้าง','ชส.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20108','สถาปัตยกรรม','ชถ.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20122','อุตสาหกรรมยาง','ทย.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20127','เมคคาทรอนิกส์และหุ่นยนต์','มค.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '20143','ยานยนต์ไฟฟ้า','ยฟ.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '21401','การจัดการโลจิสติกส์และซัพพลายเชน','ลจ.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '21901','เทคโนโลยีสารสนเทศ','ทศ.',id FROM education_level WHERE code='PWC';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30101','เทคนิคเครื่องกล','ชย.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30102','เทคนิคการผลิต','ชก.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30103','เทคนิคโลหะ','ชช.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30104','ไฟฟ้ากำลัง','ชฟ.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30105','เทคโนโลยีอิเล็กทรอนิกส์','ชอ.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30106','ช่างก่อสร้าง','ชส.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30108','เทคนิคสถาปัตยกรรม','ชถ.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30122','เทคโนโลยียางและพอลิเมอร์','ทย.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30127','เมคคาทรอนิกส์และหุ่นยนต์','มค.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '30143','เทคนิคยานยนต์ไฟฟ้า (ทวิภาคี)','ยฟ.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '31401','การจัดการโลจิสติกส์และซัพพลายเชน (ทวิภาคี)','ลจ.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '31901','เทคโนโลยีสารสนเทศ','ทศ.',id FROM education_level WHERE code='PWS';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '70401','เทคโนโลยียานยนต์','ทล.ย',id FROM education_level WHERE code='BTECH';
INSERT INTO department (code,name_th,short_name,level_id) SELECT '70419','เทคโนโลยีสารสนเทศ','ทล.ท',id FROM education_level WHERE code='BTECH';

-- สินค้า + ตัวเลือกไซซ์
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('BELT','หัวเข็มขัดตราวิทยาลัยพร้อมสาย','เส้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('NOTEBOOK','สมุดปกอ่อนตราวิทยาลัย 1 ชุด (2 โหล)','ชุด','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('PE-SUIT','ชุดพละสำหรับกิจกรรมเสริมหลักสูตร','ชุด','LETTER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'S',1 FROM product WHERE sku='PE-SUIT';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'M',2 FROM product WHERE sku='PE-SUIT';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'L',3 FROM product WHERE sku='PE-SUIT';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'XL',4 FROM product WHERE sku='PE-SUIT';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'2XL',5 FROM product WHERE sku='PE-SUIT';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'3XL',6 FROM product WHERE sku='PE-SUIT';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'5XL',7 FROM product WHERE sku='PE-SUIT';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('SHIRT-PWC','เสื้อนักเรียนปักตราวิทยาลัย ผ้าค้อมทวิว โซโก้','ตัว','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'32',1 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'34',2 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'36',3 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',4 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',5 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',6 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'44',7 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'46',8 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'48',9 FROM product WHERE sku='SHIRT-PWC';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('WORKSHIRT-KMD','เสื้อฝึกงานปักตรา อวท. ชื่อวิทยาลัย ผ้ากำมะดิน ( เสิท ) โซโก้ แถบสี ของแผนกวิชา','ตัว','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'32',1 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'34',2 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'36',3 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',4 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',5 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',6 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'44',7 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'46',8 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'48',9 FROM product WHERE sku='WORKSHIRT-KMD';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('PANTS','กางเกงนักเรียน ผ้ากำมะดิน ( เสิท ) โซโก้','ตัว','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'26',1 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'27',2 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'28',3 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'29',4 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'30',5 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'31',6 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'32',7 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'33',8 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'34',9 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'35',10 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'36',11 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'37',12 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',13 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'39',14 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',15 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'41',16 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',17 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'43',18 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'44',19 FROM product WHERE sku='PANTS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'45',20 FROM product WHERE sku='PANTS';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('TIE-NAVY','เน็คไทสีกรมท่า','เส้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('BAG','กระเป๋าวิทยาลัยเทคนิคสุราษฎร์ธานี','ใบ','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('TSQUARE','ไม้ทีพลาสติก ยี่ห้อTOTO ขนาด 60 เซนติเมตร','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('TRIANGLE','ฉากสามเหลี่ยม ยี่ห้อTOTO (45 และ 60 องศา)','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('FILE-SOLO','ตะไบหยาบ SoLo','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('COMPASS','วงเวียน HORSE','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('PENCIL','ดินสอกด ยี่ห้อ Rotring Tikky ขนาด 0.5 มม.','ด้าม','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('SHOE-M','รองเท้าคัตชูชายหนังเทียม','คู่','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',1 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'39',2 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',3 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'41',4 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',5 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'43',6 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'44',7 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'45',8 FROM product WHERE sku='SHOE-M';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'46',9 FROM product WHERE sku='SHOE-M';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('SHOE-F','รองเท้าคัตชูหญิง','คู่','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'35',1 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'36',2 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'37',3 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',4 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'39',5 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',6 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'41',7 FROM product WHERE sku='SHOE-F';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',8 FROM product WHERE sku='SHOE-F';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('BUTTON-SET','กระดุม+เข็ม (สำหรับนักเรียนหญิง)','ชุด','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('ADJ-SQUARE','ฉากปรับมุม ยี่ห้อ TOTO ขนาด 10 นิ้ว','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('SCALE-INCA','สเกลต่ำ ยี่ห้อ INCA','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('TSLIDE','ทีสไลด์ยี่ห้อ TOTO ขนาด 80 ซม.','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('WHETSTONE','หินลับมีดแบบ 2 หน้า ขนาด 5x20 ซม.','ก้อน','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('TAPE-5M','ตลับเมตร ขนาด 5 ม.','ชิ้น','NONE',false);
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('SHIRT-PWS','เสื้อนักศึกษาแขนยาวปักตราวิทยาลัย ผ้าค้อมทวิว โซโก้','ตัว','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'32',1 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'34',2 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'36',3 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',4 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',5 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',6 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'44',7 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'46',8 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'48',9 FROM product WHERE sku='SHIRT-PWS';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('WORKSHIRT-TORAY','เสื้อฝึกงานปักตรา อวท. ชื่อวิทยาลัย ผ้าโทเร โซโก้ แถบสี ของแผนกวิชา','ตัว','NUMBER',true);
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'32',1 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'34',2 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'36',3 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'38',4 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'40',5 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'42',6 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'44',7 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'46',8 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product_size (product_id,label,sort_order) SELECT id,'48',9 FROM product WHERE sku='WORKSHIRT-TORAY';
INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES ('TIE-BLACK','เน็คไทสีดำ ปักตรา อวท.','เส้น','NONE',false);

-- ใบสั่งจอง (1 ใบ ต่อ 1 แผนกวิชา)

-- ใบสั่งจอง ปวช. ช่างยนต์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20101','ใบสั่งจอง ปวช. ช่างยนต์','คัดลอกรายการจากชีต "ชย.ชฟ.ชล.ชก.ชอ."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20101' AND d.code='20101';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,15,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20101' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. ช่างกลโรงงาน
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20102','ใบสั่งจอง ปวช. ช่างกลโรงงาน','คัดลอกรายการจากชีต "ชย.ชฟ.ชล.ชก.ชอ."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20102' AND d.code='20102';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,15,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20102' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. ช่างเชื่อมโลหะ
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20103','ใบสั่งจอง ปวช. ช่างเชื่อมโลหะ','คัดลอกรายการจากชีต "ชย.ชฟ.ชล.ชก.ชอ."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20103' AND d.code='20103';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,15,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20103' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. ช่างไฟฟ้ากำลัง
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20104','ใบสั่งจอง ปวช. ช่างไฟฟ้ากำลัง','คัดลอกรายการจากชีต "ชย.ชฟ.ชล.ชก.ชอ."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20104' AND d.code='20104';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,15,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20104' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. ช่างอิเล็กทรอนิกส์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20105','ใบสั่งจอง ปวช. ช่างอิเล็กทรอนิกส์','คัดลอกรายการจากชีต "ชย.ชฟ.ชล.ชก.ชอ."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20105' AND d.code='20105';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,15,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20105' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. ช่างก่อสร้าง
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20106','ใบสั่งจอง ปวช. ช่างก่อสร้าง','คัดลอกรายการจากชีต "ก่อสร้าง"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20106' AND d.code='20106';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,280,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='WHETSTONE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,150,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='TAPE-5M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='BUTTON-SET';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,850,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20106' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. สถาปัตยกรรม
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20108','ใบสั่งจอง ปวช. สถาปัตยกรรม','คัดลอกรายการจากชีต "สถาปัต"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20108' AND d.code='20108';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,370,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='ADJ-SQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='SCALE-INCA';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,270,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='TSLIDE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='BUTTON-SET';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,15,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20108' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. อุตสาหกรรมยาง
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20122','ใบสั่งจอง ปวช. อุตสาหกรรมยาง','คัดลอกรายการจากชีต "ยาง-สารสนเทศ"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20122' AND d.code='20122';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='BUTTON-SET';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20122' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. เมคคาทรอนิกส์และหุ่นยนต์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20127','ใบสั่งจอง ปวช. เมคคาทรอนิกส์และหุ่นยนต์','คัดลอกรายการจากชีต "เมคคา"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20127' AND d.code='20127';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20127' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. ยานยนต์ไฟฟ้า
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-20143','ใบสั่งจอง ปวช. ยานยนต์ไฟฟ้า','คัดลอกรายการจากชีต "เมคคา"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-20143' AND d.code='20143';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,100,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='TSQUARE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='TRIANGLE';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,180,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='FILE-SOLO';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='COMPASS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,13,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,14,false,NULL FROM catalog c, product p WHERE c.code='DEPT-20143' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. การจัดการโลจิสติกส์และซัพพลายเชน
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-21401','ใบสั่งจอง ปวช. การจัดการโลจิสติกส์และซัพพลายเชน','คัดลอกรายการจากชีต "โลจิสติก"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-21401' AND d.code='21401';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21401' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวช. เทคโนโลยีสารสนเทศ
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-21901','ใบสั่งจอง ปวช. เทคโนโลยีสารสนเทศ','คัดลอกรายการจากชีต "ยาง-สารสนเทศ"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-21901' AND d.code='21901';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,3,true,'สั่งจองทุกคน และต้องระบุไซส์' FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='PE-SUIT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,290,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='SHIRT-PWC';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='WORKSHIRT-KMD';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,120,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='TIE-NAVY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,80,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='BUTTON-SET';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,11,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,12,false,NULL FROM catalog c, product p WHERE c.code='DEPT-21901' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคนิคเครื่องกล
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30101','ใบสั่งจอง ปวส. เทคนิคเครื่องกล','คัดลอกรายการจากชีต "ชย. ชก. ชช."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30101' AND d.code='30101';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30101' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคนิคการผลิต
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30102','ใบสั่งจอง ปวส. เทคนิคการผลิต','คัดลอกรายการจากชีต "ชย. ชก. ชช."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30102' AND d.code='30102';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30102' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคนิคโลหะ
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30103','ใบสั่งจอง ปวส. เทคนิคโลหะ','คัดลอกรายการจากชีต "ชย. ชก. ชช."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30103' AND d.code='30103';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30103' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. ไฟฟ้ากำลัง
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30104','ใบสั่งจอง ปวส. ไฟฟ้ากำลัง','คัดลอกรายการจากชีต "ชอ.ชฟ.ชถ.ชส.ทศ.ทย."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30104' AND d.code='30104';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30104' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคโนโลยีอิเล็กทรอนิกส์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30105','ใบสั่งจอง ปวส. เทคโนโลยีอิเล็กทรอนิกส์','คัดลอกรายการจากชีต "ชอ.ชฟ.ชถ.ชส.ทศ.ทย."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30105' AND d.code='30105';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30105' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. ช่างก่อสร้าง
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30106','ใบสั่งจอง ปวส. ช่างก่อสร้าง','คัดลอกรายการจากชีต "ชอ.ชฟ.ชถ.ชส.ทศ.ทย."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30106' AND d.code='30106';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30106' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคนิคสถาปัตยกรรม
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30108','ใบสั่งจอง ปวส. เทคนิคสถาปัตยกรรม','คัดลอกรายการจากชีต "ชอ.ชฟ.ชถ.ชส.ทศ.ทย."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30108' AND d.code='30108';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30108' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคโนโลยียางและพอลิเมอร์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30122','ใบสั่งจอง ปวส. เทคโนโลยียางและพอลิเมอร์','คัดลอกรายการจากชีต "ชอ.ชฟ.ชถ.ชส.ทศ.ทย."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30122' AND d.code='30122';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30122' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เมคคาทรอนิกส์และหุ่นยนต์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30127','ใบสั่งจอง ปวส. เมคคาทรอนิกส์และหุ่นยนต์','คัดลอกรายการจากชีต "เม็คคา โลจิส"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30127' AND d.code='30127';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30127' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคนิคยานยนต์ไฟฟ้า (ทวิภาคี)
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-30143','ใบสั่งจอง ปวส. เทคนิคยานยนต์ไฟฟ้า (ทวิภาคี)','คัดลอกรายการจากชีต "ชย. ชก. ชช."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-30143' AND d.code='30143';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-30143' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. การจัดการโลจิสติกส์และซัพพลายเชน (ทวิภาคี)
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-31401','ใบสั่งจอง ปวส. การจัดการโลจิสติกส์และซัพพลายเชน (ทวิภาคี)','คัดลอกรายการจากชีต "เม็คคา โลจิส"' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-31401' AND d.code='31401';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31401' AND p.sku='SHOE-F';

-- ใบสั่งจอง ปวส. เทคโนโลยีสารสนเทศ
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-31901','ใบสั่งจอง ปวส. เทคโนโลยีสารสนเทศ','คัดลอกรายการจากชีต "ชอ.ชฟ.ชถ.ชส.ทศ.ทย."' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-31901' AND d.code='31901';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='WORKSHIRT-TORAY';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,10,false,NULL FROM catalog c, product p WHERE c.code='DEPT-31901' AND p.sku='SHOE-F';

-- ใบสั่งจอง ทล.บ. เทคโนโลยียานยนต์
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-70401','ใบสั่งจอง ทล.บ. เทคโนโลยียานยนต์','คัดลอกรายการจากชีต "เม็คคา โลจิส" (ระดับ ป.ตรี ยังไม่มีใบสั่งจองจริง รอสหการยืนยันรายการ)' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-70401' AND d.code='70401';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70401' AND p.sku='SHOE-F';

-- ใบสั่งจอง ทล.บ. เทคโนโลยีสารสนเทศ
INSERT INTO catalog (academic_year_id,code,name_th,note) SELECT id,'DEPT-70419','ใบสั่งจอง ทล.บ. เทคโนโลยีสารสนเทศ','คัดลอกรายการจากชีต "เม็คคา โลจิส" (ระดับ ป.ตรี ยังไม่มีใบสั่งจองจริง รอสหการยืนยันรายการ)' FROM academic_year WHERE year_be=2570;
INSERT INTO catalog_department (catalog_id,department_id) SELECT c.id,d.id FROM catalog c, department d WHERE c.code='DEPT-70419' AND d.code='70419';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,210,1,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='BELT';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,230,2,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='NOTEBOOK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,330,3,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='SHIRT-PWS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,480,4,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='PANTS';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,5,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='TIE-BLACK';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,140,6,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='BAG';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,130,7,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='PENCIL';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,580,8,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='SHOE-M';
INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) SELECT c.id,p.id,450,9,false,NULL FROM catalog c, product p WHERE c.code='DEPT-70419' AND p.sku='SHOE-F';

-- เจ้าหน้าที่ตัวอย่าง (รหัสผ่าน: changeme — เปลี่ยนทันทีหลังติดตั้ง)
INSERT INTO staff_user (username,password_hash,full_name) VALUES
  ('admin',   crypt('changeme', gen_salt('bf')), 'ผู้ดูแลระบบ'),
  ('finance', crypt('changeme', gen_salt('bf')), 'เจ้าหน้าที่การเงิน'),
  ('issuer',  crypt('changeme', gen_salt('bf')), 'เจ้าหน้าที่จ่ายของ'),
  ('teacher', crypt('changeme', gen_salt('bf')), 'ครูที่ปรึกษา (ตัวอย่าง)');
INSERT INTO staff_user_role (staff_id,role)
SELECT id,'ADMIN'::staff_role   FROM staff_user WHERE username='admin'
UNION ALL SELECT id,'FINANCE'::staff_role FROM staff_user WHERE username IN ('admin','finance')
UNION ALL SELECT id,'ISSUER'::staff_role  FROM staff_user WHERE username IN ('admin','issuer')
UNION ALL SELECT id,'TEACHER'::staff_role FROM staff_user WHERE username='teacher';

-- ค่าตั้งค่าระบบ
INSERT INTO app_setting (key,value) VALUES
  ('promptpay', '{"type":"EWALLET","target":"0000000000","name":"กิจกรรมส่งเสริมสหการ วท.สุราษฎร์ธานี"}'),
  ('slip',      '{"max_size_mb":5,"accept":["image/jpeg","image/png","application/pdf"]}'),
  ('notify',    '{"before_expire_minutes":360,"channel":"SMS"}'),
  ('login',     '{"max_fail":5,"lock_minutes":15}');

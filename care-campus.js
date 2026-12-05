import {makeCampus,wing} from './campus-floor.js';

const hospital=[
  wing('urgent-pavilion','Urgent Care Pavilion',1,'atrium','The arrival canopy','Colored glass in the canopy follows the patient-service lines from reception to the public clinic bays.',
    'Patient Check-in:clinic|Triage Reception:clinic|Family Waiting:lounge|Visitor Services:desk|Dispensary Window:pharmacy|Patient Transport:rehab|Overnight Pantry:cafe|Discharge Lounge:lounge'),
  wing('imaging-court','Imaging Court',1,'gallery','The image gallery','A backlit sequence of illustrative images follows the history of the imaging department, from glass plates to digital displays.',
    'Imaging Reception:desk|Preparation Lounge:lounge|Ultrasound Information:imaging|Medical Imaging Gallery:imaging|Patient Records:archive|Imaging Consult:clinic|Radiography Education:class|Radiology Waiting:lounge'),
  wing('family-commons','Family Commons',1,'garden','The family garden','Raised planters and a sheltered terrace give visitors a quiet place to wait outside the family rooms.',
    'Family Welcome:desk|Children’s Library:books|Play Studio:maker|Visitor Cafe:cafe|Family Resource Desk:desk|Quiet Room:lounge|Child Life Classroom:class|Community Pantry:market'),
  wing('outpatient-wing','Outpatient Clinics',2,'atrium','The appointment court','Clinic names are cast into the brass directory. Colored bands on the terrazzo lead to the paired clinic entrances.',
    'Outpatient Desk:clinic|Cardiology Waiting:lounge|Community Nursing:clinic|Orthotic Fitting:rehab|Consultation Rooms:clinic|Mobility Support:rehab|Clinic Records:archive|Patient Library:books'),
  wing('rehabilitation','Rehabilitation Gardens',2,'rehab','The mobility garden','Different paving samples surround the practice rails. A rest terrace overlooks the accessible garden circuit.',
    'Therapy Reception:desk|Walking Studio:rehab|Hand Therapy:maker|Daily Living Studio:home|Exercise Hall:rehab|Family Training:class|Rest Terrace:lounge|Adaptive Tools:wares'),
  wing('specialist-centre','Specialist Centre',2,'pool','The reflecting courtyard','A shallow reflecting basin brings daylight into the specialist waiting rooms. The quiet benches sit under a ribbed canopy.',
    'Specialist Reception:desk|Hearing Services:clinic|Vision Services:imaging|Speech Studio:class|Specialist Waiting:lounge|Appointment Support:desk|Community Pharmacy:pharmacy|Patient Consultation:clinic'),
  wing('visitor-pavilion','Visitor Pavilion',3,'market','The visitor kitchen','A long demonstration table overlooks the visitor dining room. The glazed counters display meals and produce for the day.',
    'Visitor Dining:food|Coffee Cart:cafe|Flower Counter:garden|Reading Room:books|Visitor Assistance:desk|Gift Counter:wares|Family Meal Room:food|Terrace Lounge:lounge'),
  wing('health-education','Health Education Centre',3,'stage','The teaching forum','A stepped public forum faces the presentation screen. The teaching rooms open onto its upper promenade.',
    'Teaching Reception:desk|Community Classroom:class|Lecture Theatre:cinema|Demonstration Lab:maker|Patient Resource Library:books|Nutrition Kitchen:food|Student Exhibition:art|Seminar Rooms:class'),
  wing('community-health','Community Health Wing',3,'workshop','The outreach studio','Volunteer noticeboards flank an open activity bench. The schedule lists neighborhood events and drop-in sessions.',
    'Community Check-in:clinic|Outreach Office:desk|Interpreter Services:desk|Health Workshop:class|Community Garden:garden|Family Support:lounge|Volunteer Room:class|District Archive:archive'),
  wing('heritage-gallery','Hospital Heritage Gallery',4,'gallery','The founders’ gallery','A chronological display follows the hospital from a neighborhood dispensary to its present campus.',
    'Oral History:music|Founders’ Archive:archive|Nursing Gallery:art|Historic Pharmacy:pharmacy|Photo Reading Room:photo|Public Collections:books|Archive Classroom:class|Heritage Lounge:lounge'),
  wing('roof-terraces','Recovery Terraces',4,'garden','The sensory garden','Fragrant shrubs line the shelter walk. Raised beds and handrails divide the terrace into short accessible circuits.',
    'Garden Welcome:desk|Shade Pavilion:lounge|Garden Workshop:garden|Recovery Studio:rehab|Quiet Reading:books|Terrace Cafe:cafe|Art Therapy:art|Visitor Sunroom:lounge'),
  wing('wellbeing-centre','Wellbeing Centre',4,'observatory','The daylight lantern','A copper-framed lantern stands above the public forum. Daylight falls onto an inlaid compass at its base.',
    'Wellbeing Reception:desk|Activity Studio:rehab|Patient Advocacy:desk|Reflection Room:lounge|Community Books:books|Caring Arts:maker|Public Meeting Hall:class|Skyline Dining:food')
];

const police=[
  wing('public-services','Public Services Hall',1,'atrium','The civic seal','The district seal is set into the floor below the public hall’s high canopy. Each brass marker points to a service counter.',
    'Report Desk:report|Public Information:desk|Lost Property:property|Forms Library:archive|Appointments:desk|Visitor Waiting:lounge|Language Assistance:desk|Public Notice Room:class'),
  wing('records-exchange','Records Exchange',1,'gallery','The map archive','Historic street plans line the public gallery. The earliest plat shows the waterfront before its seawall was built.',
    'Public Records:archive|Copies Counter:desk|Map Reading:archive|Records Requests:desk|Microfilm Gallery:photo|Reading Room:books|Records Help:desk|Document Workshop:class'),
  wing('neighborhood-house','Neighborhood House',1,'garden','The association garden','Neighborhood volunteers tend the raised beds. The notice stand advertises meetings in the surrounding public rooms.',
    'Neighborhood Liaison:desk|Community Meeting:class|Youth Club:arcade|Bike Registration:sport|Visitor Cafe:cafe|Volunteer Welcome:desk|Neighborhood Archive:archive|Family Room:lounge'),
  wing('road-services','Road Services Pavilion',2,'workshop','The street education court','A model street crossing and pavement samples are installed beside the public road-awareness displays.',
    'Traffic Reports:report|Road Safety Studio:class|Cycle Workshop:maker|Permit Enquiries:desk|Accessible Travel:rehab|Traffic History:photo|School Travel:class|Public Counter:desk'),
  wing('property-house','Property Reception',2,'market','The recovery hall','Numbered collection cubbies and a staffed public counter face the hall. The gallery explains the collection process.',
    'Lost Property Desk:property|Collection Appointments:desk|Found Bicycles:sport|Document Collection:archive|Public Enquiries:desk|Claim Forms:archive|Waiting Terrace:lounge|Property Outreach:class'),
  wing('appeals-court','Review & Appeals Centre',2,'atrium','The hearing forum','A public seating gallery overlooks the forum. Printed notices outside the meeting rooms show today’s hearing order.',
    'Review Reception:desk|Appeals Counter:desk|Public Hearing:forum|Mediation Rooms:lounge|Forms Archive:archive|Visitor Assistance:desk|Meeting Gallery:forum|Reading Terrace:books'),
  wing('outreach-wing','Outreach Centre',3,'garden','The neighborhood mosaic','An inlaid district map names the community groups that contributed each tile. Its panels lead to the outreach rooms.',
    'Youth Outreach:class|District Liaison:desk|Support Waiting:lounge|Community Art:art|Language Studio:class|Family Liaison:desk|Outreach Cafe:cafe|Partner Information:books'),
  wing('civic-academy','Public Learning Centre',3,'stage','The civic auditorium','The tiered auditorium hosts public talks. Student displays surround the central presentation screen.',
    'Academy Welcome:desk|Public Lecture:cinema|Civic Classroom:class|Cycle Safety:sport|Media Literacy:photo|Research Library:books|Training Exhibition:art|Workshop Hall:maker'),
  wing('support-pavilion','Visitor Support Pavilion',3,'pool','The still-water court','A low pool and shaded benches enclose the quiet support courtyard. Independent consultation rooms face the garden.',
    'Support Reception:desk|Private Waiting:lounge|Visitor Liaison:desk|Resource Library:books|Community Support:class|Quiet Gallery:art|Interpreter Desk:desk|Family Lounge:lounge'),
  wing('history-house','District History House',4,'gallery','The district timeline','Portraits and street photography follow the district’s growth. An oral-history booth plays the voices of former residents.',
    'Station History:archive|Oral History Booth:music|Badge Collection:wares|District Photo Room:photo|Community Archive:archive|Heritage Books:books|Public Exhibition:art|History Classroom:class'),
  wing('assembly-terrace','Assembly Terrace',4,'garden','The open assembly terrace','Stone benches face a small open-air platform. The terrace is used for public meetings and neighborhood events.',
    'Public Assembly:forum|Local Groups:class|Volunteer Office:desk|Courtyard Garden:garden|Terrace Reading:books|Civic Cafe:cafe|Community Noticeboard:archive|Council Gallery:forum'),
  wing('public-forum','Coastal Civic Forum',4,'screen','The public briefing theatre','A wall-sized screen overlooks the public presentation area. A glazed foyer connects the meeting halls and press gallery.',
    'Forum Reception:desk|Press Gallery:photo|Public Briefing:forum|Public Broadcast:cinema|Civic Resource Library:books|Community Reports:report|Visitor Room:lounge|Forum Coffee:cafe')
];
export function careCampus(venue){
  const policeStation=venue.type==='police';
  return makeCampus(venue,policeStation?police:hospital,policeStation?'Public Lobby':'Patient Reception',
    policeStation?'Four public levels of neighborhood services, civic archives, hearing rooms and community facilities.':'Four public levels connecting clinics, visitor facilities, rehabilitation gardens and teaching rooms.');
}

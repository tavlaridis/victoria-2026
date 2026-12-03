const XLSX=require("xlsx");
for(const f of process.argv.slice(2)){
  const wb=XLSX.readFile(f);console.log("\n#####",f,"sheets:",wb.SheetNames.join(" | "));
  for(const sn of wb.SheetNames.slice(0,4)){const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:""});
    console.log("--",sn,"rows:",rows.length);rows.slice(0,8).forEach(r=>console.log("  ",JSON.stringify(r).slice(0,400)));}
}

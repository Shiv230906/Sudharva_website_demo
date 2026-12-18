# Allow PyMySQL to act seamlessly as MySQLdb across Windows/Linux/macOS
try:
    import pymysql
    pymysql.install_as_MySQLdb()
except ImportError:
    pass
